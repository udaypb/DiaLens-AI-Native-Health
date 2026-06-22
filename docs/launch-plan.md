# Launch Plan

## Launch Positioning

DiaLens launches as a patient-led AI health-data organizer for Type 2 diabetes.

Positioning line:

> Turn diabetes reports into a simple doctor-ready health summary.

The first proof point is upload-to-summary: a user uploads messy health data and receives a clear timeline, plain-language summary, and doctor-visit brief.

## Phase 0: Concierge Validation

Goal: validate the core promise before building a full product.

Recruit 20-30 Type 2 diabetes users who:

- Have at least one recent lab report.
- Have glucose readings or medication context.
- Feel unprepared before doctor visits.
- Are willing to review a DiaLens-style summary.

Ask each user for:

- One recent lab report.
- One glucose pattern or recent glucose concern.
- One upcoming or past doctor-visit concern.

Produce manually or semi-automatically:

- Dated timeline.
- Extracted values.
- Plain-language explanation.
- Doctor-visit brief.

Measure:

- Summary clarity.
- User trust.
- Whether the user would bring it to a doctor.
- Whether the user would upload another report.
- Which parts felt confusing, unsafe, or too generic.

## Phase 1: Private MVP

Goal: build only the upload-to-summary loop.

Inputs:

- PDF lab report.
- Image lab report.
- Glucometer photo.
- Manual glucose entry.
- Short text note.

Outputs:

- Extracted values.
- User confirmation.
- Timeline.
- Plain-language summary.
- Doctor-visit brief.

Safety requirements:

- Every insight includes source and confidence.
- Every summary uses "not medical advice" framing.
- The product avoids diagnosis, treatment recommendation, medication changes, or certain causal claims.
- Uncertain extractions remain visibly uncertain until confirmed.

Private MVP activation metric:

- First useful summary generated in under 5 minutes.

Private MVP retention metric:

- User uploads a second report or logs follow-up glucose within 14 days.

## Phase 2: Patient-Led Launch

Goal: acquire patients directly and prove repeat use.

Primary channels:

- Diabetes communities.
- Family and caregiver groups.
- WhatsApp and Facebook groups.
- Health creators.
- Reddit communities where allowed.
- Landing page with report-summary demo.
- Waitlist and private invite flow.

Clinics can provide credibility and user discovery, but they are not the first sales motion.

Launch funnel:

1. User lands on the product page.
2. User sees report-to-summary proof.
3. User joins waitlist or private beta.
4. User uploads a report.
5. User confirms extracted values.
6. User receives summary and doctor brief.
7. User returns with a second report or follow-up glucose value.

## Phase 3: Expansion

Add features only after upload-to-summary value is validated.

Expansion order:

1. Lightweight lifestyle context.
2. Caregiver sharing.
3. Public benchmark ranges with conservative wording.
4. Lifestyle simulation.
5. Physician-facing views.
6. EHR integrations.
7. Community benchmarks.

Expansion gates:

- Add lifestyle context after users ask why values changed.
- Add caregiver sharing after patients ask to send summaries to family.
- Add public benchmarks after extracted values and safety language are reliable.
- Add physician-facing views after repeated patient-side doctor brief usage.
- Add community benchmarks only after privacy, consent, and anonymization are mature.

## Validation Tests

Comprehension test:

- 10 users read their summary and explain back what it says.
- Pass condition: users correctly identify key values, what changed, and what is uncertain.

Trust test:

- 10 users mark each insight as useful, confusing, unsafe, or not useful.
- Pass condition: useful insights clearly outnumber confusing or unsafe insights.

Extraction test:

- Test common lab reports for glucose, HbA1c, cholesterol, weight, blood pressure, and date.
- Pass condition: errors are caught by confirmation flow before summaries rely on them.

Safety review:

- Review generated summaries for diagnosis, medication advice, dosage advice, and certain causal claims.
- Pass condition: none appear in launch outputs.

Launch funnel test:

- Measure landing page visit to first upload to generated summary.
- Pass condition: users can complete the first value loop without live help.

