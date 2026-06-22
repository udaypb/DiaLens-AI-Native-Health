# MVP

## Goal

Prove the patient-led launch wedge:

> A Type 2 diabetes patient can upload messy health data and get a clear timeline, plain-language summary, and doctor-visit brief in minutes.

The MVP is not the full chronic disease platform. It is the smallest trustworthy product that proves upload-to-summary value.

## Launch ICP

Motivated Type 2 diabetes patients who already have lab reports, glucose readings, or medication context and feel unprepared before doctor visits.

They need:

- A simple explanation of what their diabetes-related data says.
- A dated view of recent values.
- A summary they can bring to a doctor.
- Confidence that the app is organizing information, not diagnosing or prescribing.

## V1 Feature Scope

### 1. Upload-To-Summary Loop

Inputs:

- PDF lab report.
- Image lab report.
- Glucometer photo.
- Typed glucose value.
- Short text note.

Outputs:

- Extracted values.
- User confirmation view.
- Dated health timeline.
- Plain-language summary.
- Doctor-visit brief.

Success metric: user receives a useful first summary in under 5 minutes.

### 2. Extraction And Confirmation

The system should extract:

- Glucose values.
- HbA1c.
- Cholesterol values.
- Weight when present.
- Blood pressure when present.
- Report date.
- Source document or input type.

Every extracted value should include:

- Source.
- Confidence.
- Confirmation status.
- Original value and unit.

Success metric: extraction accuracy is good enough for user correction rather than blind trust.

### 3. Timeline

The timeline should show:

- Date.
- Data type.
- Extracted or entered value.
- Source.
- Confirmation state.
- Short plain-language explanation.

Success metric: user can understand what changed without reading the original report.

### 4. Plain-Language Summary

The summary should explain:

- What data was added.
- Which values appear relevant.
- What changed across available data.
- What is uncertain or missing.
- What the user may want to ask a doctor.

Success metric: users can explain back the summary in their own words.

### 5. Doctor-Visit Brief

The brief should include:

- Recent timeline.
- Key extracted values.
- User-entered glucose readings or notes.
- Important unknowns.
- Questions to discuss with a doctor.
- Medical boundary language.

Success metric: user would bring the brief to an appointment.

## Explicitly Out Of V1

Do not include these in the first MVP build:

- Community benchmarks.
- Lifestyle simulator.
- EHR integrations.
- Doctor dashboard.
- Genomic therapy narrative.
- Caregiver sharing.
- Full biometric onboarding.
- Broad voice-first mixed-language experience.

These remain part of the broader strategy, but they should not distract from proving the upload-to-summary wedge.

## Definition Of Done

The MVP is successful if a user can:

1. Upload a diabetes-related lab report or image.
2. Add a glucose value or short note.
3. Review extracted values with source and confidence.
4. Correct or confirm extracted values.
5. See a dated health timeline.
6. Read a plain-language summary.
7. Generate a doctor-visit brief.
8. Understand that DiaLens is not diagnosing, prescribing, or replacing a doctor.

## Metrics

Activation:

- Time from landing page to first upload.
- Time from upload to useful summary.
- First extraction success rate.

Comprehension:

- Percentage of users who can explain back the summary.
- Percentage of users who understand what is uncertain.
- Percentage of users who understand the product is not medical advice.

Trust:

- User-rated summary usefulness.
- User-rated insight trust.
- User correction rate.
- Unsafe or confusing insight rate.

Retention:

- Second report upload within 14 days.
- Follow-up glucose entry within 14 days.
- Doctor brief regenerated or shared by the user.

