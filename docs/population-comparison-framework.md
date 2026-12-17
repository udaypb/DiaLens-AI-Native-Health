# DiaLens Population Comparison Framework

> **Scope:** How DiaLens compares a user's reviewed biomarkers against demographically similar populations **100% locally in the browser**, what exists today, and how to scale it across all metrics safely.
> **Trust Boundary:** Per [safety-and-trust.md](file:///Users/udaypb/Documents/AI_Native_Health_App/docs/safety-and-trust.md), population percentiles are **descriptive statistical context only**—never a medical diagnosis, risk prediction, or personalized treatment target.

---

## 1. What Exists Today

DiaLens already performs client-side population comparisons in [population.tsx](file:///Users/udaypb/Documents/AI_Native_Health_App/web/components/atlas/population.tsx):

| Layer | Current Implementation | Coverage & Limits |
| --- | --- | --- |
| **US Cohort Snapshots** | Static `web/public/data/nhanes.json` (`11 KB`, `84` cohorts from CDC NHANES 2017–2018, ages `20–79`, stratified by `sex` and `ageLow`–`ageHigh`) | Covers **7 of 22** built-in metrics (`hba1c`, `hdl`, `cholesterol`, `creatinine`, `alt`, `ast`, `bmi`) using `p10`, `p25`, `median`, `p75`, `p90`, `n` |
| **Remaining Metrics** | Falls back to `metrics[id].typical` (`Band Low`, `Midpoint`, `Band High`) | No empirical population distribution or sample size |
| **Global Benchmarks** | Static `web/public/data/who-bmi.json` (`122 KB`) + optional `/api/population` refresh (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`) | Mean adult (18+) **BMI only** by country and sex |
| **Profile Pre-fill** | Uses local Character Profile (`birthYear`, `referenceSex`) from `vault-v2` | Age clamped to `20–79`; no secondary cohort filters |
| **Percentile Output** | `VisualBandBar` + coarse tier text (`< P10`, `Within P10–P90`, `> P90`) | No interpolated numeric percentile rank (e.g., `64th percentile`) |

---

## 2. Target Population Comparison Framework

```mermaid
flowchart LR
  A["User Measurements<br/>(normalized to canonical units)"] --> B["Local Peer Matcher<br/>(age, sex, optional BMI/fasting)"]
  C["Static Cohort Snapshots<br/>(nhanes.json · all 22 metrics)"] --> B
  B --> D{"Cohort n >= 30?"}
  D -- Yes --> E["Quantile Interpolator<br/>(P5..P95 -> est. percentile)"]
  D -- No --> F["Broaden Cohort<br/>(wider age bracket / all BMI)"]
  E --> G["Population UI & Ask DiaLens Context<br/>(descriptive band + source citation)"]
  F --> G
```

### A. Cohort Data Model (`web/public/data/nhanes.json` v2)
Expand the offline snapshot pipeline using public CDC NHANES cycles (2017–2018 + 2021–2023) to cover **all 22 built-in metrics** (`GHB`, `GLU`, `HDL`, `TCHOL`, `TRIGLY`, `LDL`, `BIOPRO`, `CBC`, `BPXO`, `HSCRP`, `FERTIN`, `VID`, `BMX`):

```ts
export interface PopulationCohort {
  metric: string;          // canonical metric id
  sex: 'female' | 'male' | 'all';
  ageLow: number;
  ageHigh: number;
  bmiTier?: 'all' | 'underweight' | 'normal' | 'overweight' | 'obese';
  fasting?: boolean;       // relevant for glucose & triglycerides
  n: number;               // unweighted/weighted sample size (floor >= 30)
  p5: number;
  p10: number;
  p25: number;
  median: number;
  p75: number;
  p90: number;
  p95: number;
  source: string;          // e.g. "CDC NHANES 2021–2023"
}
```

### B. Peer Matching & Sparse-Cohort Fallback
1. **Unit Normalization:** Normalize the user's latest measurement via `normalized()` ([health.ts](file:///Users/udaypb/Documents/AI_Native_Health_App/web/lib/health.ts)) before lookup so `mmol/L` or `µmol/L` inputs compare accurately against US NHANES units.
2. **Hierarchical Matching:**
   - **Exact tier:** `metric` + `sex` + `ageLow–ageHigh` + optional `bmiTier` / `fasting`.
   - **Automatic broadening (`n < 30` guard):** If a filtered slice has `n < 30`, automatically drop optional dimensions (`bmiTier` → `'all'`, then wider age band) and display which peer group is shown so small-sample noise is never presented as a benchmark.
3. **Custom / AI-Discovered Biomarkers:** Metrics added dynamically via Biomarker Manager have no NHANES snapshot; cleanly display the user's printed report range or custom band with a clear `"No public cohort snapshot for custom markers"` notice.

### C. Percentile Interpolation Engine (`web/lib/population.ts`)
Replace the 3-bucket check (`< P10`, `P10–P90`, `> P90`) with **piecewise linear interpolation** across `[p5, p10, p25, median, p75, p90, p95]`:
- Outputs an estimated percentile (`< 5th`, `5th–95th`, `> 95th` — clamped at extremes to avoid false precision in the tails).
- Formats neutral, non-prescriptive copy:
  - *Example:* `"5.5 % — around the 52nd percentile among female adults aged 30–39 in CDC NHANES (n = 412)."`

### D. Separation of Concerns (Population vs. Clinical Reference)
Every comparison view must visually and textually separate two concepts that users often confuse:
1. **Where others sit (Population Distribution):** Surveyed NHANES quantiles (`P10–P90`, shaded `P25–P75`). Note that for skewed markers (e.g., `LDL`, `CRP`, `BMI`), the population median can sit *above* optimal clinical reference intervals.
2. **Clinical / Report Reference Band:** Overlay a subtle marker or line for the user's **printed report range** (when available) so the user sees both *peer context* and *lab range* side by side.

### E. Privacy & Local-First Guarantees
- **Zero telemetry:** User age, sex, BMI, and biomarker values stay strictly in browser memory (`Population` + `vault-v2`).
- **No dynamic cohort APIs for personal data:** `nhanes.json` is shipped as a static asset; only public country-level WHO aggregates (`/api/population`) ever make a network request (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`).
- **Ask DiaLens Integration:** Optionally include the computed peer percentile line in `buildHealthContext()` ([ai-context.ts](file:///Users/udaypb/Documents/AI_Native_Health_App/web/lib/ai-context.ts)) so local Q&A can answer *"How does my HbA1c compare to people my age?"* without hallucinating statistics.

---

## 3. Phased Delivery Scope

1. **Phase 1 — Math & Core Coverage:**
   - Extract `web/lib/population.ts` with unit-normalized lookup, `estimatePercentile()`, and unit tests.
   - Expand `nhanes.json` offline generator script to cover the remaining 15 built-in metrics (including blood pressure, fasting glucose, triglycerides, hemoglobin, ferritin, CRP, uric acid, bilirubin, and vitamin D).
2. **Phase 2 — Multi-Dimension Peer Filters & Visual Overlay:**
   - Add optional **BMI tier** and **Fasting** toggles in [population.tsx](file:///Users/udaypb/Documents/AI_Native_Health_App/web/components/atlas/population.tsx) with automatic `n >= 30` fallback.
   - Overlay the user's **report reference band** onto `VisualBandBar` alongside `P25–P75`.
3. **Phase 3 — Global & Chat Integration:**
   - Add WHO country-level **Blood Pressure** and **Fasting Glucose** averages alongside BMI in the `Around the world` tab.
   - Feed computed peer percentiles into `buildHealthContext()` for **Ask DiaLens**.
