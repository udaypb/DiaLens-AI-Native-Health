# Safety And Trust

DiaLens handles health information and must maintain conservative medical boundaries from the first product decision.

## Product Position

DiaLens is an AI-native health intelligence platform. It organizes, explains, summarizes, and contextualizes health data.

DiaLens is not:

- A doctor.
- A diagnostic device.
- A prescription engine.
- A dosage recommendation system.
- A replacement for clinical judgment.

## Allowed Product Behaviors

The app may:

- Extract user-confirmed structured data from uploads, speech, photos, and text.
- Explain medical terms in plain language.
- Show personal trends over time.
- Identify possible correlations in user history.
- Create doctor-visit summaries.
- Suggest questions to discuss with a clinician.
- Compare values against public benchmark ranges with clear caveats.
- Mark uncertainty and ask for confirmation.

## Disallowed Product Behaviors

The app must not:

- Diagnose disease.
- Prescribe medication.
- Recommend medication or dosage changes.
- Claim certainty about causes or future outcomes.
- Tell users to ignore medical advice.
- Hide uncertainty from users.
- Present population benchmarks as individualized medical conclusions.

## Insight Requirements

Every important insight should include:

- Source context: where the data came from.
- Confidence: how certain the system is.
- Time window: what period the insight covers.
- User confirmation status: confirmed, inferred, or approximate.
- Medical boundary: whether the user should discuss it with a doctor.

Example:

> This appears to be a pattern in your data over the last 30 days, but it is not medical advice. Please discuss treatment decisions with your doctor.

## User Control

Patients should control:

- What data is saved.
- Which caregivers can see summaries.
- Which doctor briefs are shared.
- Whether community benchmarking is enabled.
- Whether anonymized data can contribute to aggregate insights.

Caregiver views should be read-only by default.

## Data Handling Principles

- Treat all health data as sensitive.
- Store provenance for every extracted value.
- Preserve uploaded source documents unless the user deletes them.
- Keep uncertainty visible instead of forcing false precision.
- Prefer confirmation workflows before using extracted data in important summaries.
- Design for auditability from day one.

