# DiaLens Atlas — delivery plan

## Product outcome
Turn patient-owned records into a navigable body map and reviewed longitudinal measurements. Desktop: anatomy layers / 3D body / focused insight, with bottom timeline. Phone: touch orbit, scrollable layer controls, stacked insight and timeline.

## Delivery sequence
1. Inspect Human Atlas reference and licenses; preserve existing product documents.
2. Build original dark atlas interface using real BodyParts3D geometry, selective layers, camera presets, explosion, organ selection and timeline.
3. Add device-only vault (OPFS with IndexedDB fallback), local text/PDF/image OCR extraction, review gate, manual entry, reports and symptom notes.
4. Add interactive trends and evidence-labeled population context; no invented percentiles.
5. Check parser, storage logic, compilation and production assets; document limits and delivery.

## Acceptance criteria
- No upload, extracted text or patient profile leaves the browser.
- Demo data is explicitly marked and never merged with patient records.
- Unreviewed extraction cannot enter charts; preserve source text, units and dates.
- Reference ranges are taken from the report or supplied by user, not invented.
- Real anatomy remains illustrative, not reconstructed from scans; absence of a report means unknown, not healthy.
- Large/unsupported/encrypted/corrupt input has a visible recovery path.
- Controls work through keyboard or equivalent HTML controls; reduced motion and WebGL failure supported.
- Raw scans can be stored but are not diagnostically interpreted. Universal medical parsing is not a truthful guarantee.

## Evidence and decisions
- Reference: https://human-atlas-seven.vercel.app/ — side system controls, anatomical selection, camera presets and bottom explosion controls.
- BodyParts3D licensing: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html — CC BY 4.0; attribute DBCLS. Selected optimized meshes sourced through reference atlas; geometry extraction documented in asset script.
- WHO GHO: https://www.who.int/data/gho/info/gho-odata-api — free country/sex population indicators, not universal age-matched laboratory percentiles.
- NHANES: https://wwwn.cdc.gov/nchs/nhanes/ — US-only age/sex laboratory microdata; survey weights required. No unvalidated cohort claims.

## Scope and risks
The user's current broad atlas request supersedes the earlier diabetes-only MVP exclusions; original strategy documents remain unchanged. Local heuristic extraction and OCR are assistive, not a clinical AI model. A validated local model and specialist scan workflows are later milestones. Browser storage can be evicted and is not encrypted by this app. Export gives a user-controlled backup.

## Work log
- Inspected repository strategy and live reference controls.
- Verified authoritative public data and anatomy licensing.
- Started app setup; no patient files used in development.
- User rejected the initial dark dashboard styling; revised to match the supplied light full-screen atlas reference.
- Expanded anatomy to all 2,234 named pieces and fifteen systems; per-piece explosion and progressive loading added.
- Implemented local source vault, review gate, manual symptoms, reports, time windows, source tables, export/delete, age/sex cohorts and WHO country comparisons.
- 14 focused tests passed; strict typecheck passed; first production build succeeded.
- Addressing starter dependency advisories before final validation and private publication.
- Organ-level atlas, signal matrix, Body lab simulation and biomarker reference window delivered. Records now map each biomarker to several organs (`web/lib/organ.ts`); tapping an organ in 3D focuses it with labeled signals, and a new `/api/biomarker` route fetches fixed-catalog Wikipedia summaries (CC BY-SA) with no patient data sent. Female view adapts the reference silhouette and hides male reproductive geometry (no female-scanned mesh exists). Body lab morphs the reference body (bulk, posture, muscle, knee flex) from simulated values; educational only.
