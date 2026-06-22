# Safety And Trust

DiaLens handles health information and must maintain conservative medical boundaries from the first product decision.

## Product Position

DiaLens is an AI-native consumer health organizer. It organizes, explains, summarizes, and contextualizes health data so patients can better understand records and prepare for doctor visits.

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

## V1 Safety Posture

The first launch should stay inside organization, explanation, summarization, and visit preparation.

V1 should avoid:

- Diagnosis.
- Treatment recommendations.
- Medication changes.
- Dosage advice.
- Individualized prediction.
- Certain causal claims.
- Claims that a value means a specific disease state without clinician review.

V1 should prefer:

- "This report appears to show..."
- "This value was found in your uploaded document..."
- "This may be worth discussing with your doctor..."
- "This is uncertain until confirmed..."
- "This is not medical advice."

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

## Regulatory References

These references should inform product wording, safety boundaries, privacy design, and launch review:

- FDA Clinical Decision Support Software guidance: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software
- FTC Health Breach Notification Rule guidance: https://www.ftc.gov/business-guidance/resources/complying-ftcs-health-breach-notification-rule-0
- HHS HIPAA covered entity guidance: https://www.hhs.gov/hipaa/for-professionals/covered-entities/index.html

Operating assumption for v1:

DiaLens should be treated as a consumer health product handling sensitive health data, even if it is not initially a covered entity or business associate under HIPAA. Privacy, consent, breach notification readiness, and data minimization should be designed conservatively from day one.
