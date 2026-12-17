# DiaLens Sources Catalog

> **Purpose:** Canonical inventory of all data, knowledge, anatomy, and processing sources used by DiaLens, including their local/network posture, licensing, coverage, and safety boundaries.
> **Trust Boundary:** Per [safety-and-trust.md](safety-and-trust.md), external and static reference sources provide **descriptive and educational context only**—never a diagnosis, individualized risk prediction, or treatment target. User records and personal identifiers never leave the browser.

---

## 1. Population & Epidemiological Benchmarks

| Source | Origin & Endpoint / File | Scope & Metrics Covered | Refresh & Privacy Posture | License & Attribution | Known Gaps / Caveats |
| --- | --- | --- | --- | --- | --- |
| **CDC NHANES** *(National Health and Nutrition Examination Survey)* | [CDC NHANES](https://wwwn.cdc.gov/nchs/nhanes/)<br/>Generator: [`scripts/prepare-cohorts.py`](../scripts/prepare-cohorts.py)<br/>Static asset: [`web/public/data/nhanes.json`](../web/public/data/nhanes.json) | **Current (v1):** 2017–2018 cycle (`DEMO_J`, `GHB_J`, `BIOPRO_J`, `HDL_J`, `TCHOL_J`, `BMX_J`) — 7 of 22 built-in metrics (`hba1c`, `hdl`, `cholesterol`, `creatinine`, `alt`, `ast`, `bmi`), ages `20–79`, `P10–P90`, `n >= 60`.<br/>**Target (v2):** Expand using 2017–2018 + 2021–2023 cycles to cover `glucose`, `triglycerides`, `ldl`, `hemoglobin`, `vitaminD`, `systolicBp`, `diastolicBp`, `restingHr`, `ferritin`, `crp`, `uricAcid`, `bilirubin`, and optionally derived `egfr` with `P5–P95` quantiles. | **100% offline static JSON** bundled in `web/public/data/`. Zero runtime network calls; zero personal data sent. | Public domain (US Government / CDC NCHS). | • US civilian noninstitutionalized population only.<br/>• `tsh` (last in 2011–2012 `THYROD_G`) and `spo2` are not in 2017–2018 or 2021–2023.<br/>• `ferritin` (`FERTIN_J`/`FERTIN_L`) covers females 12–49 and children 1–5 only.<br/>• `egfr` is not a direct column (requires CKD-EPI 2021 derivation from `LBXSCR`).<br/>• Fasting labs (`glucose`, `triglycerides`, `ldl`) require subsample weights (`WTSAF2YR`), not `WTMEC2YR`. |
| **WHO GHO** *(Global Health Observatory)* | [WHO GHO OData API](https://www.who.int/data/gho/info/gho-odata-api)<br/>Static asset: [`web/public/data/who-bmi.json`](../web/public/data/who-bmi.json)<br/>API proxy: [`web/app/api/population/route.ts`](../web/app/api/population/route.ts) | **Current:** Mean adult (18+) BMI (`NCD_BMI_MEAN`) by country and recorded sex.<br/>**Target (Phase 3):** Country-level Blood Pressure and Fasting Glucose averages. | Dated local JSON snapshot with optional user-triggered refresh via same-origin proxy (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, no user parameters). | WHO Open Data. | Country-level ecological averages only; survey years vary by country; not age-matched to the user. |

---

## 2. Clinical Standards, Terminology & Reference Intervals

| Source | Implementation / File | Role in DiaLens | Privacy & Update Posture | Notes / Caveats |
| --- | --- | --- | --- | --- |
| **LOINC** *(Logical Observation Identifiers Names and Codes)* | [`web/lib/health.ts`](../web/lib/health.ts) (`metrics[id].loinc`) | Canonical clinical identifiers for the 22 built-in biomarkers and vitals. | Static in-app metadata; no network calls. | Used for structured alignment and future interoperability; does not imply diagnostic interpretation. |
| **HL7 FHIR R4** *(Observation & Bundle)* | [`web/lib/extract.ts`](../web/lib/extract.ts) | Parses local FHIR JSON bundles and multi-component Observations (e.g., blood pressure) into reviewable measurement candidates. | 100% local in-browser parsing; no server upload. | Preserves source units, comparators, dates, and lab-supplied reference ranges. |
| **DICOM Standard** | [`web/lib/extract.ts`](../web/lib/extract.ts) (`dicom-parser`) | Reads local DICOM metadata (modality, body region, study description/date) and preserves original file reference. | 100% local in-browser parsing. | Metadata-only; no image diagnosis, slice rendering, or 3D reconstruction. |
| **Built-in Educational Reference Bands** | [`web/lib/health.ts`](../web/lib/health.ts) (`typical`)<br/>[`web/lib/profile.ts`](../web/lib/profile.ts) (`ageReferenceBand`) | General adult reference bands and age/sex-adjusted educational intervals (e.g., `hemoglobin`, `creatinine`, `ferritin`, `uricAcid`, `egfr`, `tsh`) when a lab report omits its own range. | Static in-app logic; zero network calls. | Never overrides a user's printed report reference range; educational context only. |
| **CKD-EPI 2021** *(Planned candidate)* | Offline cohort script (if enabled for `egfr`) | Race-free creatinine-based eGFR formula (`LBXSCR` + age + sex) to derive US population quantiles for `egfr`. | Computed offline in generator script only. | Must be labeled clearly as CKD-EPI 2021 estimated distribution rather than direct lab measurement. |

---

## 3. Biomarker & Medical Reference Knowledge

| Source | Origin & Endpoint / File | Role in DiaLens | Refresh & Privacy Posture | License & Attribution |
| --- | --- | --- | --- | --- |
| **Wikipedia REST API** | `https://en.wikipedia.org/api/rest_v1/page/summary/`<br/>API proxy: [`web/app/api/biomarker/route.ts`](../web/app/api/biomarker/route.ts) | Fetches plain-language encyclopedia summaries for the Biomarker Reference Window. | Same-origin proxy accepting **only** whitelisted built-in `metric` IDs (`metrics[id].wiki`). 24h cache; zero patient values or free text sent. | Wikipedia text under **CC BY-SA 4.0**. |
| **Built-in Biomarker Descriptions** | [`web/lib/health.ts`](../web/lib/health.ts) (`metrics[id].about`) | Plain-language descriptions for all 22 built-in biomarkers. | 100% offline; serves as automatic fallback when Wikipedia is unavailable. | Authored in-repo for educational context. |

---

## 4. 3D Anatomy & Visual Assets

| Source | Origin & Scripts / Assets | Role in DiaLens | Privacy & Runtime Posture | License & Attribution |
| --- | --- | --- | --- | --- |
| **BodyParts3D (DBCLS)** | [BodyParts3D License](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)<br/>Scripts: [`scripts/prepare-anatomy.py`](../scripts/prepare-anatomy.py), [`scripts/prepare-organs-glb.mjs`](../scripts/prepare-organs-glb.mjs)<br/>Assets: `web/public/anatomy/` | 15 anatomical systems and 2,234 named 3D meshes, plus solo-view organ GLBs. | Static compressed assets (~32 MB total) loaded progressively from app origin. | **CC BY 4.0** — Attribute **DBCLS** (Database Center for Life Science). |
| **Reference Silhouette Caveat** | [`web/components/atlas/body.tsx`](../web/components/atlas/body.tsx) | Illustrative adult reference mesh (female view adapts silhouette and hides male reproductive geometry). | Rendered locally via Three.js. | Illustrative only; never reconstructed from patient imaging. |

---

## 5. On-Device Processing, AI & Local Storage

| Source / Engine | Implementation / File | Role in DiaLens | Privacy & Fallback Posture |
| --- | --- | --- | --- |
| **PDF.js** (`pdfjs-dist`) | [`web/lib/extract.ts`](../web/lib/extract.ts) | Extracts text from local PDF lab reports (up to 30 pages / 50 MB). | Runs 100% in-browser; falls back to local OCR on sparse-text pages. |
| **Tesseract.js** (`tesseract.js`) | [`web/lib/extract.ts`](../web/lib/extract.ts) | Local English OCR for scanned PDFs and images (PNG/JPEG/WebP/BMP, up to 25 MP). | Language data served from app origin—never from a third-party CDN at processing time. |
| **WebLLM** (`@mlc-ai/web-llm`) | [`web/lib/ai-worker.ts`](../web/lib/ai-worker.ts)<br/>[`web/lib/ai-context.ts`](../web/lib/ai-context.ts) | Opt-in on-device WebGPU inference for assistive biomarker extraction and **Ask DiaLens** Q&A. | Runs strictly on-device in a Web Worker; falls back to deterministic regex extraction and deterministic summary replies when WebGPU is unavailable. |
| **Local Vault v2 (OPFS + IndexedDB)** | [`web/lib/vault-v2.ts`](../web/lib/vault-v2.ts) | Stores user profile (`profile.json`), biomarker catalog overrides, append-only health events (`events/*.ndjson`), organ states (`organs/*.json`), and original uploaded files. | Strictly browser-local; not encrypted by the app; user-controlled JSON/original export and delete. |

---

## 6. User-Supplied & Custom Sources

| Source | Implementation / File | Role in DiaLens | Rules & Limitations |
| --- | --- | --- | --- |
| **User Lab Reports & Manual Entries** | [`web/components/atlas/record-dialog.tsx`](../web/components/atlas/record-dialog.tsx)<br/>[`web/components/atlas/organ-note-dialog.tsx`](../web/components/atlas/organ-note-dialog.tsx) | Primary source of personal measurements, printed lab reference ranges, and symptom observations. | Must pass through the user review gate before entering charts or organ states. Printed report ranges take precedence over general reference bands. |
| **Custom & AI-Discovered Biomarkers** | [`web/lib/biomarker-catalog.ts`](../web/lib/biomarker-catalog.ts)<br/>[`web/components/atlas/biomarker-manager.tsx`](../web/components/atlas/biomarker-manager.tsx) | User-defined or locally discovered biomarkers beyond the 22 built-in metrics. | No NHANES cohort snapshot available; population view displays user/custom reference bands with an explicit notice. |
| **Illustrative Demo Records** | [`web/lib/health.ts`](../web/lib/health.ts) (`demoRecords`) | Sample multi-date dataset for exploring DiaLens without uploading personal files. | Explicitly labeled as illustrative sample data and kept isolated from the user's device workspace. |
