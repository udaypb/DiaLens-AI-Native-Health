# DiaLens Health Atlas

Interactive anatomy and device-only patient record exploration. See the parent `docs/atlas-delivery-plan.md` and `docs/atlas-implementation.md` for scope, decisions and validation.

## Run
Requires Node 22.13+ (Node 24 recommended).

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Open the printed local URL. Choose **Add record** to read a report locally, review values and save it to this browser. **Health insights** opens trends, records and population context. **Use my records** exits the clearly marked sample workspace.

No patient files, identifiers or text are sent to the server. The sole API route retrieves fixed WHO public statistics. Originals remain in OPFS (IndexedDB fallback); reviewed values in IndexedDB. Browser data is not encrypted by this app and can be evicted; use export and original download for backups.

## Asset provenance
BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Mesh source: https://human-atlas-seven.vercel.app/models/atlas.json . Anatomy packed into separate system files; no reference application code copied. License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html . UI follows the screenshot supplied by the user.

OCR: Tesseract.js / Tesseract.js-core and English trained data, Apache-2.0. PDF.js: Apache-2.0. Three.js: MIT. Libraries retain their package licensing.

Public data: CDC NHANES 2017–2018, MEC survey weights; WHO GHO NCD_BMI_MEAN, dated 2016 values in the snapshot. These are descriptive estimates, not clinical targets.

This is a functional prototype. It does not provide universal AI parsing, diagnosis, scan reconstruction, a patient-specific body model or clinical-grade validation.
