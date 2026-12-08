<div align="center">

<img src="docs/assets/hero-banner.png" alt="DiaLens — Interactive 3D Health Atlas & Local-First Medical Intelligence" width="100%" />

<h1>DiaLens</h1>

<p>
  <strong>AI-native 3D health atlas and local-first personal health intelligence platform.</strong><br />
  Turn messy lab reports, scans, and notes into a navigable 3D body map, reviewed longitudinal trends, and plain-language context — all inside your browser.
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Three.js-3D%20Atlas-0f172a?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Cloudflare-Workers%20%2F%20Vinext-f38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Privacy-Local--First%20OPFS%20%2B%20IndexedDB-0d9488?style=flat-square" alt="Local-First" />
  <img src="https://img.shields.io/badge/On--Device%20AI-WebLLM%20%2B%20Tesseract%20OCR-6366f1?style=flat-square" alt="On-Device AI" />
  <img src="https://img.shields.io/badge/Anatomy-BodyParts3D%20(CC%20BY%204.0)-475569?style=flat-square" alt="BodyParts3D CC BY 4.0" />
</p>

<p>
  <a href="#-overview">Overview</a> •
  <a href="#-key-capabilities">Key Capabilities</a> •
  <a href="#-screenshots">Screenshots</a> •
  <a href="#-architecture--privacy">Architecture & Privacy</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-documentation">Documentation</a> •
  <a href="#-safety--attribution">Safety & Attribution</a>
</p>

</div>

---

## 🧭 Overview

Healthcare has a data problem, but patients have a friction problem. People do not want another manual tracker — they want something that remembers everything, connects lab numbers to real anatomy, and explains health in plain language they can actually use.

**DiaLens** combines a long-term vision for an AI-native personal health operating system with a working **3D Health Atlas** (`web/`):

- **Zero-upload privacy:** Your files, OCR text, and reviewed measurements stay on your device in OPFS and IndexedDB.
- **Real anatomical context:** 2,234 optimized BodyParts3D meshes across 15 systems and 13 focusable organs, mapped to 14 core biomarkers.
- **Mandatory human review:** Heuristic extraction, local OCR, and optional on-device WebGPU AI suggestions always pass through a confirmation gate before entering your timeline.

---

## ✨ Key Capabilities

### 🫀 Interactive 3D Anatomy Atlas & Organ Solo View
- **15 Anatomical Systems / 2,234 Pieces:** Progressive, silhouette-first compressed geometry loading with camera presets (`¾`, `Front`, `Side`, `Back`), auto-rotate, tap-to-inspect structure labels, and a per-piece **Explode** slider.
- **13 Focusable Organs:** Isolate the Heart, Lungs & airways, Brain, Liver & gallbladder, Pancreas, Stomach, Intestines, Kidneys, Bladder, Endocrine glands, Eyes, Bones & joints, or Postural muscles with their feeding vessels.
- **Sub-Structure Inspection:** Toggle individual anatomical sub-groups (e.g., Heart chambers, valves, coronary arteries, cardiac veins) with bidirectional 3D hover picking and floating beacon labels.
- **Reference Silhouettes:** Switch between the adult male reference and an adapted female silhouette view.

### 🧪 Body Lab Simulation
- **Interactive Morphing:** Adjust simulated biomarker values to morph the reference body (bulk, posture, muscle tone, knee flex) and preview how report ranges or general reference bands color each organ.
- **Non-Destructive:** Simulations seed only from reported metrics and reset cleanly on save, mode switch, or restore.

### 📄 Local-First Record Ingestion & On-Device AI
- **Multi-Format Extraction:**
  - **TXT / CSV / TSV:** Instant local biomarker parsing with unit and multi-date preservation.
  - **PDF (`pdfjs-dist`):** Local text extraction up to 30 pages / 50 MB, falling back to local English OCR on sparse-text pages.
  - **Images (`tesseract.js`):** On-device English OCR up to 25 MP using self-hosted WASM and traineddata under `web/public/ocr/`.
  - **FHIR JSON & DICOM:** Extracts `Bundle`/`Observation` entries from FHIR JSON and study metadata (`modality`, body region, date) from DICOM without diagnostic image claims.
- **Opt-In On-Device AI (`@mlc-ai/web-llm`):** On WebGPU-capable browsers, run `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` completely in-browser to extract structured measurements and merge them with regex results.
- **Demo vs. Device Workspace:** Explore illustrative sample records out of the box, or switch to **My records** for private device-only storage.

### 📈 Trends, Biomarker Reference & Population Context
- **Longitudinal Trends:** Interactive Recharts timelines with time-window filters (`6 months`, `1 year`, `All time`) and report-supplied reference bands.
- **Biomarker Knowledge Window:** Fixed-catalog plain-language summaries and Wikipedia REST context (`/api/biomarker`).
- **Population Context:** Compare values against **CDC NHANES 2017–2018** (84 MEC-weighted age/sex cohorts) and **WHO GHO** historical adult BMI snapshots (`/api/population`).

---

## 📸 Screenshots

> **Note:** Live app screenshots require running `vinext dev` or `wrangler dev` on **Node.js >= 22.13.0** (`v20.19.5` is currently active in this environment). Once booted on Node 22+, capture and place screenshots in `docs/assets/` for the four core views below:

| View | Planned Asset | Description |
| :--- | :--- | :--- |
| **3D Health Atlas** | `docs/assets/screenshot-atlas.png` | Light full-viewport 3D body with floating Systems panel, camera rail, and Explode slider |
| **Organ Solo View** | `docs/assets/screenshot-organ-solo.png` | Isolated organ render with `MeshPhysicalMaterial`, sub-structure switches, and biomarker beacons |
| **Body Lab & Insights** | `docs/assets/screenshot-body-lab.png` | Interactive morph sliders, signal matrix, and organ status rings |
| **Record Review & Trends** | `docs/assets/screenshot-records-trends.png` | Local OCR / WebLLM extraction review gate and longitudinal biomarker chart |

---

## 🏗 Architecture & Privacy

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           Browser (100% Local)                          │
│                                                                         │
│  Records (PDF / Image / TXT / CSV / FHIR / DICOM)                       │
│     ├─► pdfjs-dist + Tesseract.js OCR (self-hosted WASM)                │
│     ├─► Regex Parser + Optional WebLLM (Qwen2.5-1.5B WebGPU)            │
│     └─► Mandatory Human Review Gate                                     │
│           ├─► OPFS (Original Files, IndexedDB fallback)                 │
│           └─► IndexedDB (Reviewed Records & Measurements)               │
│                                                                         │
│  3D Engine (Three.js + BodyParts3D .bin meshes)                         │
│     └─► 15 Systems · 13 Solo Organs · Vertex Morph Shader · Body Lab    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Fixed-parameter public queries only
                                │ (Zero patient data, zero PHI)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Vinext / Cloudflare Workers API                      │
│  • GET /api/population  → Fixed WHO GHO NCD_BMI_MEAN proxy              │
│  • GET /api/biomarker   → Whitelisted biomarker ID → Wikipedia summary  │
└─────────────────────────────────────────────────────────────────────────┘
```

- **No upload endpoint:** Patient files, extracted text, and personal measurements never leave the browser.
- **No silent persistence:** Unreviewed extractions cannot enter charts or organ scores.
- **User-controlled backups:** Export reviewed records as JSON or download stored original files at any time.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **UI & Framework** | React 19, Vinext, Vite 8, Base UI, shadcn/ui, Tailwind CSS v4, Lucide Icons |
| **3D & Visualization** | Three.js (`MeshPhysicalMaterial`, PMREM `RoomEnvironment`, custom vertex morphing), Recharts |
| **Local Parsing & AI** | `pdfjs-dist`, `tesseract.js`, `dicom-parser`, `@mlc-ai/web-llm` (WebGPU) |
| **Storage** | Browser OPFS (Origin Private File System) + IndexedDB |
| **Runtime & Tooling** | Cloudflare Workers (`wrangler`), TypeScript 5.9, `oxlint`, `oxfmt`, `node --test` |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js `>= 22.13.0`** (Node 24 recommended; required by `vinext`, `wrangler`, and `node --experimental-strip-types`)

### Run Locally

```bash
cd web
npm ci
npm run dev
```

Open the local URL printed in the terminal. Choose **Add record** to test local extraction, **Health insights** to inspect organs, records, and population comparisons, or **Use my records** to leave the sample workspace.

### Verification Commands

```bash
cd web
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm test            # Unit tests for extraction, health, organs, anatomy, and AI parsing
npm run lint        # oxlint static analysis
npm run build       # Production Vinext + Cloudflare Workers build
```

---

## 📁 Project Structure

```text
.
├── AGENTS.md                        # Repository agent-team rules
├── README.md                        # You are here
├── docs/
│   ├── assets/hero-banner.png       # README hero banner
│   ├── atlas-delivery-plan.md       # Atlas milestones, acceptance criteria & work log
│   ├── atlas-implementation.md      # Technical architecture, validation & release gates
│   ├── charter.md                   # Long-term company charter & market thesis
│   ├── product-strategy.md          # Business-level MVP & product strategy
│   ├── mvp.md                       # Focused diabetes wedge MVP scope
│   ├── launch-plan.md               # Validation & rollout sequence
│   ├── safety-and-trust.md          # Medical safety boundaries & trust principles
│   └── agent-team/                  # Five-agent team manifest, role cards & protocols
├── scripts/
│   ├── prepare-anatomy.py           # Packs BodyParts3D geometry into per-system .bin files
│   └── prepare-cohorts.py           # Generates NHANES 2017–2018 cohort aggregates
└── web/                             # Main web application
    ├── app/                         # Vinext app pages & zero-PHI public API routes
    ├── components/atlas/            # 3D body, organ detail, Body lab, trends, record dialog
    ├── lib/                         # Extraction, AI parsing, organ mapping, vault, health logic
    └── public/                      # Compressed anatomy meshes, OCR WASM, PDF worker, NHANES/WHO data
```

---

## 📚 Documentation

- **[Atlas Implementation](docs/atlas-implementation.md)** — Architecture, supported record formats, validation, and release gates.
- **[Atlas Delivery Plan](docs/atlas-delivery-plan.md)** — Scope, acceptance criteria, and engineering work log.
- **[Safety & Trust](docs/safety-and-trust.md)** — Conservative medical boundaries, uncertainty handling, and regulatory posture.
- **[Product Strategy](docs/product-strategy.md)** & **[MVP](docs/mvp.md)** — Long-term diabetes & chronic-care product thesis.
- **[Agent Team](docs/agent-team/TEAM.md)** — Five-agent operating model and cost-aware runtime policy.

---

## 🛡 Safety & Attribution

### Medical Boundary
DiaLens is an **educational and personal health organization tool**. It is **not** a medical device, diagnostic tool, prescription engine, or substitute for clinical judgment. Reference ranges, Body lab simulations, and population distributions are not personalized treatment targets, and the 3D anatomy is a reference model rather than a patient-specific scan reconstruction.

### Open-Source & Public Data Credits
- **3D Anatomy:** [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) © The Database Center for Life Science (DBCLS), licensed under **CC BY 4.0**.
- **Population Cohorts:** CDC NHANES 2017–2018 (MEC survey-weighted estimates) and [WHO Global Health Observatory](https://www.who.int/data/gho/info/gho-odata-api) (`NCD_BMI_MEAN`).
- **Knowledge & Libraries:** Wikipedia REST API (CC BY-SA 4.0), Three.js (MIT), PDF.js (Apache-2.0), Tesseract.js (Apache-2.0).
