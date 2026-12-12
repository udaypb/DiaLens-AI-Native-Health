# DiaLens Organ-Level Health Evolution — Spec & Implementation Plan

> **Perspective:** `dialens-manager` synthesis across Product & Systems (`dialens-principal-product-systems`), AI & Platform (`dialens-principal-ai-platform`), and Product Experience (`dialens-product-experience`).
> **Medical & Privacy Boundary:** In accordance with [safety-and-trust.md](safety-and-trust.md), all models, timelines, and 3D organ visuals organize *user-reviewed* records and educational reference ranges. They never diagnose, prescribe, or predict individual disease outcomes.

---

## 1. Current State Audit (Baseline)

| Layer | Baseline Implementation | Gap vs. Target "Character Evolution" |
| :--- | :--- | :--- |
| **Storage** (`web/lib/vault.ts`) | IndexedDB `dialens-device-v1` (`records`, `files` stores) + OPFS `dialens-records/<id>` for raw uploaded files. | No structured per-organ files, no user profile (age/DOB), no incremental event log, no snapshot/timeline cache. |
| **Health Data** (`web/lib/health.ts`) | Flat `HealthRecord[]` containing `Measurement[]` across 14 biomarkers (`hba1c`, `glucose`, `ldl`, `hdl`, `cholesterol`, `triglycerides`, `alt`, `ast`, `creatinine`, `egfr`, `hemoglobin`, `tsh`, `vitaminD`, `bmi`). | No manual organ/part-level observations (e.g., symptoms, vitals, lifestyle notes), no user age at observation, no data-freshness decay. |
| **Organ State** (`web/lib/organ.ts`) | `allOrganStates()` statelessly recomputes 13 `OrganState`s on every render from `latestByMetric()`. `organParts` maps sub-structures via regex only for 3D visibility/hovering. | Sub-structures (`heart.coronary`, `liver.lobes`, etc.) have no individual health state or history. Reference bands are static (`metrics[id].typical`), ignoring user age and sex. |
| **3D Rendering** (`web/components/atlas/body.tsx`) | Three.js `0.186.0` loading 15 gzipped BodyParts3D `.bin` files (2,234 meshes). Single vertex morph shader (`uBulk`, `uPosture`, `uMuscle`, `uKnee`, `uFeminine`) + procedural 3D noise `MeshPhysicalMaterial` in solo view. | Organs look clean/glossy but lack true subsurface scattering (SSS), anatomical textures (normal/thickness/AO maps), physiological motion (heartbeat/breathing), zoom-level detail, and time-scrubbing interpolation. |

---

## 2. Target Architecture: The "Living Character" Model

Think of the user's health profile like an RPG character sheet backed by an **immutable event log** and **materialized per-organ state files**, all living inside the browser's **Origin Private File System (OPFS)** (with IndexedDB fallback).

```text
Browser OPFS: /dialens-vault/
├── profile.json                 # Character baseline (birthYear, sex, heightCm, createdAt)
├── body-state.json              # Latest aggregated body morph + overall vitality summary
├── events/
│   └── 2026.ndjson              # Append-only reviewed HealthEvents (labs, manual inputs, notes)
├── organs/                      # 13 lightweight, self-contained organ state files (~2–8 KB each)
│   ├── heart.json               # Organ score, freshness, sub-part states, timeline keyframes
│   ├── liver.json
│   ├── kidneys.json
│   └── ... (10 more)
└── originals/                   # Raw uploaded PDFs, images, FHIR, DICOM blobs
    └── <recordId>
```

### Why This File Layout Is Clean & Fast
1. **O(1) Organ Focus:** Opening the Heart solo view reads `organs/heart.json` directly—no need to scan or re-parse all historical lab reports.
2. **Append-Only Auditability:** `events/YYYY.ndjson` is an immutable log of every reviewed measurement, manual entry, or correction. If scoring weights or age-bands improve in a future app update, we can deterministically replay `events/*.ndjson` to regenerate `organs/*.json` and `body-state.json`.
3. **Zero-Server Privacy:** Everything stays in OPFS + IndexedDB. Exporting the user's entire health character is a single `.json` bundle download.

---

## 3. Data Contracts & Schemas

### 3.1 User Profile (`profile.json`)
```ts
export interface UserProfile {
  schemaVersion: 1;
  id: string;
  birthYear: number;            // Used to compute ageAtEvent = eventYear - birthYear
  birthMonth?: number;          // Optional 1–12 for finer age calculation
  referenceSex: 'male' | 'female';
  heightCm?: number;            // Enables weight -> BMI derivation on manual weight input
  createdAt: string;            // ISO timestamp
  updatedAt: string;
}
```

### 3.2 Append-Only Event Log (`events/YYYY.ndjson`)
Every change—whether from an uploaded PDF/OCR/WebLLM extraction (after human review), a manual biomarker entry, or a manual organ/part note—creates a `HealthEvent`:

```ts
export type EventSource = 'lab_upload' | 'manual_metric' | 'manual_organ_note' | 'vitals_wearable';

export interface HealthEvent {
  id: string;
  timestamp: string;            // ISO date-time of observation (YYYY-MM-DD or full ISO)
  userAge: number;              // Computed from profile.birthYear at timestamp
  source: EventSource;
  recordId?: string;            // Links to originals/<recordId> if file-backed
  reviewedByUser: true;         // Enforces mandatory human-review gate
  metrics?: Array<{
    metric: string;             // e.g. 'hba1c', 'egfr'
    value: number;
    unit: string;
    low?: number;
    high?: number;
    excerpt?: string;
  }>;
  organInputs?: Array<{
    organ: OrganId;
    partId?: string;            // Optional sub-structure, e.g. 'coronary', 'lobes', 'spine'
    kind: 'symptom' | 'observation' | 'lifestyle' | 'imaging_note';
    label: string;              // Plain-language tag (e.g., "Mild knee stiffness")
    severity?: 1 | 2 | 3;       // 1 = mild, 2 = moderate, 3 = notable (non-diagnostic)
    note?: string;
  }>;
}
```

### 3.3 Lightweight Per-Organ File (`organs/<organId>.json`)
Each of the 13 organs maintains its own compact JSON file:

```ts
export interface OrganPartState {
  partId: string;               // Matches organParts[organId] (e.g., 'chambers', 'coronary')
  status: OrganStatus;          // 'good' | 'watch' | 'attention' | 'unknown'
  score?: number;               // 0..1 normalized
  freshness: number;            // 0..1 time-decay confidence (1.0 = recent, decays over months)
  contributingMetrics: string[];
  recentNotes: Array<{ date: string; userAge: number; label: string; severity?: number }>;
}

export interface OrganKeyframe {
  date: string;                 // YYYY-MM-DD
  userAge: number;
  status: OrganStatus;
  score?: number;
  freshness: number;
  partScores: Record<string, number | undefined>;
  triggerEventId: string;
}

export interface OrganFile {
  schemaVersion: 1;
  organ: OrganId;
  updatedAt: string;
  current: {
    status: OrganStatus;
    score?: number;             // 0..1
    freshness: number;          // 0..1 (prevents stale 3-year-old labs from looking "live")
    userAge?: number;
    signals: Signal[];          // Latest normalized signals with age/sex reference bands
    parts: Record<string, OrganPartState>;
  };
  /** Ordered snapshots for instant timeline / age scrubbing without full event replay */
  timeline: OrganKeyframe[];
}
```

### 3.4 Time, Age & Freshness Engine
1. **Age- & Sex-Aware Reference Context:** Extend `metrics` in `web/lib/health.ts` with optional age/sex reference band resolvers (e.g., eGFR expected baseline shifts with age; Hemoglobin and Creatinine ranges differ by `referenceSex`). Always display `rangeOrigin: 'report' | 'age_reference' | 'general'` so the user sees *why* a band was chosen.
2. **Freshness Decay (Confidence, Not Penalty):** A lab result from 2 weeks ago has `freshness ≈ 1.0`; a result from 18 months ago decays smoothly (half-life of 365 days, floored at `0.25`). In the 3D view, low freshness desaturates/dims the status glow rather than falsely claiming an organ is healthy or unhealthy.
3. **Sub-Structure Mapping:** Map biomarkers and manual inputs directly to `OrganPart`s (e.g., `ldl`/`triglycerides` → `heart.coronary`; `hba1c` → `eyes.retina` & `kidneys.arteries`; `alt`/`ast` → `liver.lobes`; `vitaminD` → `bones.spine` & `bones.legs`). Manual organ/part notes attach directly to the chosen `partId`.
4. **Lifetime Timeline Scrubber:** A clean UI slider (by **Date** or **User Age**, e.g., `Age 28 → Age 34`) reads `timeline` keyframes across `organs/*.json` and linearly interpolates `OrganState`, `BodyMorph`, and 3D shader uniforms in real time—giving the "character evolving across their lifetime" experience.

---

## 4. 3D Organ Rendering Framework Evaluation

Current rendering uses **Three.js (`0.186.0`)** + **BodyParts3D** `.bin` meshes + procedural 3D noise in `MeshPhysicalMaterial`. It is fast and well-integrated, but looks slightly plasticky because BodyParts3D meshes lack UV-mapped anatomical textures, subsurface scattering (SSS) thickness maps, and organic motion.

| Option | Realism & Visual Ceiling | Browser / Local-First Fit | Integration Effort | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **1. Three.js (Upgraded Pipeline + Z-Anatomy GLBs)** | **High.** Supports `MeshPhysicalMaterial` `transmission`, `thicknessMap`, `attenuationColor`, `clearcoat`, baked normal/AO maps, and WebGPU `TSL` shaders. | **100% Local.** Static `.glb` assets cached in browser/CDN; zero external APIs. | **Low–Medium.** Preserves existing 2,234-part picker, camera presets, and vertex morph shader. | **Recommended** |
| **2. React Three Fiber (`@react-three/fiber` + `drei`)** | Same as Three.js (it wraps Three.js). | **100% Local.** | **Medium.** Cleaner React state binding, but requires refactoring `body.tsx` imperative refs. | Optional DX upgrade later |
| **3. Babylon.js** | **High.** Built-in PBR, Node Material Editor, Scene Inspector. | **100% Local.** | **High.** Requires rewriting `body.tsx`, `anatomy-picker.ts`, and GLSL morph shaders for minimal visual gain over Three.js. | Not recommended |
| **4. VTK.js** | **Scientific/Volumetric.** Great for CT/MRI slices & DICOM volumes, poor for organic character rendering. | **100% Local.** | **High.** Wrong abstraction for consumer anatomy atlas. | Not recommended (only for future DICOM viewer) |
| **5. BioDigital Human SDK** | **Very High** (pre-authored medical art). | **Poor.** Cloud-hosted, proprietary licensing, external network dependency. | **Locked-in.** Cannot bind custom OPFS organ-part shaders or vertex morphs freely. | Rejected (violates local-first privacy) |

### How to Make Current Three.js Organs Look Dramatically More Realistic (Without Breaking Existing Features)
1. **Isolate via `soloOverrides` Group:** Keep BodyParts3D `.bin` meshes for full-body mode and as fallback. For **Organ Solo View**, lazy-load high-detail **Z-Anatomy** (CC-BY-SA) `.glb` models compressed with `gltf-transform` (`EXT_meshopt_compression` + `KHR_mesh_quantization`) and baked **Normal**, **Roughness**, **Ambient Occlusion**, and **Thickness** maps.
2. **True Subsurface Scattering (SSS) via `MeshPhysicalMaterial`:**
   - Configure `transmission` (`0.15–0.45`), `ior: 1.38`, `thicknessMap` (baked in Blender from inverted AO), `attenuationColor` (deep oxygenated red/amber), `attenuationDistance`, and wet `clearcoat` (`0.35`, `clearcoatRoughness: 0.12`).
   - Tune studio HDRI (`PMREM`) for moist biological tissue.
3. **Zoom-Driven Progressive Detail (Semantic & Geometry LOD):**
   - Use `camera.position.distanceTo(controls.target) / organRadius` in the render loop to progressively reveal finer sub-structures (vessels, valves, ducts, cross-section cutaways) and swap in higher-detail `THREE.LOD` meshes + micro-vascular normal maps as the user zooms in.
4. **Subtle Physiological Life & Organ-State Shaders:**
   - Drive subtle `prefers-reduced-motion`-aware vertex animations (`heart` pulse, `lungs` breathing) and per-part status/freshness uniforms directly from `organs/<organId>.json`.

---

## 5. Phased Implementation Plan

### Phase 1: Local Vault v2 & Organ State Engine (`web/lib/`)
- **Files:** `web/lib/vault-v2.ts`, `web/lib/profile.ts`, `web/lib/evolution.ts`; update `web/lib/organ.ts` and `web/lib/health.ts`.
- **Work:**
  - Implement OPFS directory manager (`/dialens-vault/profile.json`, `events/*.ndjson`, `organs/*.json`, `body-state.json`) with IndexedDB fallback/migration from `dialens-device-v1`.
  - Build deterministic event reducer `applyEventsToOrgans(profile, events)` → generates `OrganFile`s with `OrganPartState`, `freshness` decay, age/sex reference bands, and `timeline` keyframes.
  - Add unit tests (`evolution.test.ts`, `vault-v2.test.ts`).
- **Acceptance Criteria:** Existing `records` migrate cleanly; adding a measurement or manual organ note updates `organs/<id>.json` and `body-state.json`; `npm test` and `npm run typecheck` pass.

### Phase 2: Manual Organ/Part Input & Lifetime Timeline UI (`web/components/atlas/`, `web/app/page.tsx`)
- **Files:** `web/components/atlas/organ-note-dialog.tsx`, `web/components/atlas/timeline-scrubber.tsx`; update `web/app/page.tsx` and `web/components/atlas/structure-detail.tsx`.
- **Work:**
  - Add `UserProfile` settings (birth year, reference sex, optional height).
  - Add **"Log observation"** inside Organ Solo View so users can attach manual notes/symptoms/vitals directly to an organ or sub-part (e.g., `heart.coronary`, `bones.spine`).
  - Add the **Lifetime Evolution Scrubber** (Date / Age slider) that interpolates `organStates` and `bodyMorph` smoothly across `timeline` keyframes, plus one-click character vault export.
- **Acceptance Criteria:** Scrubbing age/date updates 3D organ tones and body morph at 60 FPS with zero network calls; medical boundary disclaimers remain visible.

### Phase 3: Realistic 3D Organ Pipeline & Zoom-LOD Upgrade (`scripts/`, `web/components/atlas/body.tsx`)
- **Files:** `scripts/prepare-organs-glb.mjs`, `web/lib/organ-materials.ts`, update `web/components/atlas/body.tsx`.
- **Work:**
  - Process Z-Anatomy `.glb` assets for priority solo organs (**Heart, Lungs, Liver, Kidneys, Brain**) with baked normal/AO/thickness maps and `meshopt` compression (`< 1.5 MB` per organ).
  - Upgrade `organPhysical()` in `body.tsx` to load `.glb` into `soloOverrides` with `thicknessMap`, `attenuationColor`, subtle heartbeat/breathing animation, and zoom-threshold LOD sub-structure reveal.
  - Bind per-part status and `freshness` uniforms from `organs/<id>.json`.
- **Acceptance Criteria:** Solo organ load `< 500 ms` on cache; 60 FPS orbit on desktop & mid-range mobile; graceful fallback to existing BodyParts3D `.bin` meshes for organs not yet upgraded.
