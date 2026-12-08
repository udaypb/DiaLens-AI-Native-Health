# Health Atlas implementation

## Experience
The requested screenshot supersedes the initial dark dashboard direction. Final direction: light full-viewport atlas, natural tissue palette, compact floating system card, right camera rail, bottom explosion slider. Health information lives in a separate panel. Mobile exposes systems through a compact toggle and stacks health controls.

## Architecture
- App in `web/`: React + Vinext, Three.js, Base UI primitives, Recharts.
- Fifteen anatomical systems / 2,234 real optimized BodyParts3D pieces.
- Geometry is compressed and loaded by system, silhouette first, with three concurrent loads thereafter. Rendering is limited to ~30fps, pixel ratio capped at 1.5, and one material is shared per system. Separate named piece meshes retain tap selection and support per-piece explosion offsets. This is a reference adult male, not patient-specific geometry.
- Record reader and charts loaded on demand. OCR engine and English language data are served from this app, never from a third-party CDN at processing time.
- OPFS stores originals; IndexedDB stores reviewed records and provides the file fallback for browsers without OPFS. No upload endpoint exists. Storage errors preserve the review form.
- The only app API route retrieves a fixed WHO indicator with no user parameters. Records, text, profile filters and measurements are never sent to this route.

## Supported records
- TXT, CSV, TSV: local text extraction, recognized biomarker rows.
- PDF: local PDF.js text extraction; sparse-text pages fall back to local English OCR; maximum 30 pages and 50MB.
- PNG/JPEG/WebP/BMP: local OCR; 25MP limit.
- FHIR JSON: Bundle/Observation extraction of names, values, dates, units and reference ranges.
- DICOM: modality, body region, study description/date only; source file retained. No image diagnosis, slice rendering or 3D reconstruction.
- Other formats: local source storage with manual notes/measurements; no fictitious extraction.
- Fourteen named measurements; exact numeric candidates only. Inequalities remain in source text. Dates and units must be reviewed. Recognized unit conversions preserve range endpoints. Multi-date text maintains observation dates.

## Population data
- NHANES 2017–2018: 84 age/recorded-sex cohorts for HbA1c, HDL, total cholesterol, creatinine, ALT, AST and BMI. Ten-year age bands 20–79. MEC-weighted empirical P10/P25/median/P75/P90. Suppress cohorts below n=60. Sample counts are unweighted. No confidence intervals or clinical percentile claims. Population includes different clinical contexts, medications and pregnancy statuses; these are not individually matched.
- WHO GHO: historical adult BMI by country and recorded sex. Dated snapshot and refresh; no age-matching claim. Browser CORS is unavailable, so a fixed same-origin public-data route proxies the WHO request.
- Scripts in `scripts/` reproduce anatomy packing and NHANES aggregates. WHO adapter endpoint is in `web/app/api/population/route.ts`.

## Validation
- TypeScript strict checking passed.
- 14 automated tests passed: exact extraction, source units, inequalities, false matches, unit conversion/ranges, dates, CSV, FHIR, unsupported and malformed files, explicit demo identity.
- Production build passed before final dependency updates; final build recorded in delivery log.
- WebMCP selection contract registered; valid selection succeeded, invalid system rejected.
- WHO endpoint integration returned 981 public rows; failure keeps the dated snapshot.
- No patient files were used. No clinical validation or PDF/OCR/device browser interaction testing claimed. Responsive layout implemented; cross-device visual QA remains unverified.

## Remaining limits / release gates
- Heuristic parsing plus OCR is not a validated AI medical parser and cannot parse every health record reliably. Review is mandatory.
- No diagnostic scan interpretation, personalized model geometry, female anatomical mesh, offline app shell, encrypted vault or cloud synchronization.
- All anatomy assets total approximately 32MB compressed, loaded progressively. OCR downloads only on demand. Full anatomy is materially heavier than a typical dashboard.
- Browser data can be evicted; structured export and original download provide backups. No automatic cloud backup. Exported data is sensitive and user-controlled.
- PDFs with complex forms, multi-column reports and image OCR need broader fixture/real-device testing before patient release.
- No authentication or clinical-grade security/compliance claim. Private demo deployment is a prototype delivery, not a clinical release.

## Organ signals, Body lab and reference window (2026-09-11)
- `web/lib/organ.ts` defines 13 focusable organs with atlas piece matchers, the biomarker→organs matrix (one biomarker, many organs), per-organ status (report range preferred, otherwise a general reference band), and the body morph model (bulk / posture / muscle / knee) used by the shader.
- `web/components/atlas/body.tsx` patches every system material with a vertex-shader deformation (shared uniforms, per-system weights) so the same meshes morph smoothly between lean/upright and heavy/slouched, plus a feminine silhouette pass. Pan is enabled alongside orbit and zoom. Focused organs ghost the rest of the atlas, fly the camera in, and carry 3D beacon icons with HTML labels and leader lines driven imperatively from the render loop.
- `web/app/api/biomarker/route.ts` is a second fixed-parameter public-data route: it accepts only a whitelisted biomarker id and proxies Wikipedia REST summaries with a descriptive User-Agent (Wikimedia edge 403s default agent strings), 24h cache, and graceful 502 fallback to the built-in description.
- Body lab (`web/components/atlas/playground.tsx`) seeds sliders only from reported metrics; untouched unmeasured tests never dilute organ status. Simulation resets on save, mode switch or restore.
- Signal matrix tab renders reviewed biomarkers as columns and organs as rows; dots open the biomarker window or focus the organ in 3D.

## Atlas polish (2026-09-11, second pass)
- Explode fixed at the root: Base-UI slider variants (`data-horizontal:*`) are not emitted by this Tailwind setup, so tracks/fills rendered at 0px. globals.css now styles `[data-slot=slider-track]` (4px), `[data-slot=slider-range]` and gives `[data-base-ui-slider-control]` a 24px hit band — every slider (explode + Body lab) clicks and drags correctly.
- Layer alignment: the morph shader now applies one identical deformation to every system (no per-system weights), so skin, muscles and skeleton can never separate — no doubled bones or muscles at any BMI/morph extreme.
- Reference-style piece marking: tapping a structure that is not part of a catalog organ highlights that mesh (pulsing teal emissive) and anchors a 3D ring-and-dot marker with a glass label + leader line; organ-mapped pieces dive straight into the organ solo view.
- Organ solo view: focusing an organ hides the rest of the atlas and shows only that organ's pieces across every system it spans (e.g. hepatic veins with the liver), with biomarker beacons distributed around the organ on a fibonacci arc, closer zoom (min distance 0.12), and a full detail box (score ring, per-signal value + status + band origin, back-to-body).
- Trends moved out of the side sheet into a 920px centered workspace dialog (Trends header button, "Open trend" from the biomarker window): metric pills, time-window, report-range switch, 360px chart, timeline. The sheet now holds Organs / Records / Population context only.

## Organ detail pass (2026-09-11, third pass)
- Realistic solo-view renders: MeshPhysicalMaterial (clearcoat + sheen, roughness .42) with PMREM studio environment lighting (RoomEnvironment) and ACES filmic tone mapping — organs read as solid, moist tissue instead of flat opaque blobs. No new dependencies; three.js addons only.
- Per-organ sub-structures (`organParts` in lib/organ.ts, 13 organs covered): e.g. Heart = Chambers & walls (7) · Valves & cusps (11) · Coronary arteries (52) · Cardiac veins (19); Brain = cortex/cerebellum/brainstem/nuclei/ventricles/cerebral arteries/veins; Liver = lobes/biliary/hepatic arteries/portal+hepatic veins; etc. Organ matchers extended so an organ's feeding vessels (coronary, renal, hepatic, mesenteric, gastric, splenic, suprarenal, ophthalmic, cerebral) appear in its solo view.
- STRUCTURES panel in the organ card: a switch per group toggles those pieces in 3D (piece counts from a one-time atlas.json pass); hovering a row anchors a 3D ring marker + floating label at the group centroid with a leader line; hovering the 3D model raycasts and highlights the matching row (bidirectional, hidden groups are not pickable).
- Deeper zoom in solo view (min distance .05). Base-UI Switch onCheckedChange passes the NEW checked value — hide-list semantics inverted accordingly.

## On-device SLM extraction (2026-11-17)
- The record review step gains an opt-in "Scan with on-device AI" button next to "Extract from this text"; it is hidden with a WebGPU notice on browsers without `navigator.gpu`.
- `web/lib/ai-parse.ts` runs WebLLM with Qwen2.5-1.5B-Instruct q4f16 (~1 GB, WebGPU, cached after the first download) and asks for a JSON array of metric, value, unit, date, range and evidence; `parseAiJson` validates every row against the 14 known metrics, exact printed values, ISO dates and ordered ranges.
- Report text, prompts and results stay in the browser; only model weights are fetched once from the MLC CDN. Self-hosting them under `web/public/models` is a documented follow-up.
- Regex extraction remains the instant baseline; AI rows merge into the same mandatory review form and are marked with `[AI]` excerpts when the model gives no source line.
- Limitations: small-model accuracy, OCR noise in the input text, and no diagnostic claim — every suggestion still needs human review before saving.
