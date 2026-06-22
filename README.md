# DiaLens

AI-native diabetes intelligence platform for zero-friction chronic disease management.

DiaLens turns messy health data into organized memory, simple explanations, personal trends, lifestyle simulations, caregiver summaries, benchmark comparisons, and eventually doctor-ready intelligence.

## Charter

Intelligent agents are enabling a new level of personalization in medical care. We can now use agent harnesses to analyze personalized health data, whether that is a diagnostic test, genome scan, EHR data, or wearable information, and produce highly contextual, user-specific suggestions.

At the same time, two major scientific shifts are occurring:

- The cost of generating personalized diagnostics is falling rapidly. Genome sequencing costs have dropped faster than Moore's law, and new diagnostics are entering the market for early detection of many health signals.
- The cost of producing n-of-1 genetic therapies is falling. Personalized medicines can increasingly be designed and delivered through vectors like mRNA, and regulators have shown more openness to carefully governed patient access.

Together, abundant data, better diagnostics, lower-cost personalized therapies, and intelligent agents can change care delivery. They can help patients understand disease risk earlier, act with more context, and access treatment pathways for serious illnesses more democratically.

DiaLens begins with diabetes because it is lifelong, data-rich, lifestyle-sensitive, and emotionally exhausting. The broader mission is an AI-native personal health operating system that helps patients, caregivers, and doctors work from shared, structured health intelligence.

## Product Thesis

People do not want another diabetes tracker. They want something that remembers everything, understands what matters, and explains health in a way they can actually use.

Healthcare has a data problem, but patients have a friction problem. DiaLens exists to remove every unnecessary step between a user and understanding their health.

## MVP Direction

The v1 MVP should prove one launch wedge:

> A Type 2 diabetes patient can upload messy health data and get a clear timeline, plain-language summary, and doctor-visit brief in minutes.

Launch positioning:

> Turn diabetes reports into a simple doctor-ready health summary.

Initial wedge:

- Patient-led launch.
- Motivated Type 2 diabetes patients who already have lab reports or glucose readings.
- Users who feel unprepared for doctor visits and want simple, organized context.

V1 capabilities:

- Upload PDF or image lab reports.
- Add a glucometer photo, typed glucose value, or short text note.
- Extract values with source, confidence, and user confirmation.
- Create a dated health timeline.
- Generate a plain-language summary.
- Generate a doctor-visit brief.

Deferred until after v1 proof:

- Community benchmarks.
- Lifestyle simulator.
- EHR integrations.
- Doctor dashboard.
- Genomics and personalized therapy narrative.
- Caregiver sharing.

## Safety Positioning

DiaLens is not a doctor, diagnostic tool, prescription engine, or replacement for clinical judgment.

The product should:

- Organize health data.
- Explain trends.
- Summarize records.
- Highlight patterns and uncertainty.
- Suggest questions to discuss with a doctor.
- Provide benchmark context without overclaiming.

The product should not:

- Diagnose disease.
- Prescribe medication.
- Recommend dosage changes.
- Claim certainty about future outcomes.
- Replace doctor judgment.

Trust is part of the product. Every important insight should carry source context, confidence, and clear boundaries.

## Repository Map

- [docs/charter.md](docs/charter.md): company charter and long-term market thesis.
- [docs/product-strategy.md](docs/product-strategy.md): DiaLens business-level MVP and product strategy.
- [docs/mvp.md](docs/mvp.md): focused MVP scope, success metrics, and definition of done.
- [docs/launch-plan.md](docs/launch-plan.md): validation, private MVP, patient-led launch, and expansion sequence.
- [docs/safety-and-trust.md](docs/safety-and-trust.md): medical safety boundaries and trust principles.

## Near-Term Build Questions

- What is the first target platform: iOS, Android, web, or cross-platform mobile?
- Which upload path should anchor the first prototype: lab PDF or lab image?
- Which model workflow owns extraction, confirmation, and uncertainty tracking?
- What storage boundary is required for PHI from day one?
- What is the minimum privacy posture required before concierge validation with real user reports?
