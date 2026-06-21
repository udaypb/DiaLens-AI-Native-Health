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

The MVP should prove one idea:

> A user can give DiaLens messy health information, and DiaLens turns it into organized, understandable, useful health intelligence with minimal effort.

Core MVP capabilities:

- Zero-friction onboarding with device-native biometrics and simple fallback access.
- Multimodal health input through PDFs, photos, images, speech, chat, and manual entry.
- AI extraction and categorization for glucose, HbA1c, cholesterol, weight, blood pressure, prescriptions, dates, and report types.
- Lifestyle context collection for sleep, meal timing, exercise, stress, medication adherence, travel, illness, and mood.
- Simple trend visualizations with progressive complexity and plain-language explanations.
- AI summaries for daily, weekly, monthly, doctor-visit, and "what changed" views.
- Public benchmark comparisons with conservative medical framing.
- Basic lifestyle simulation for sleep, walking, late dinners, and junk-food scenarios.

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
- [docs/safety-and-trust.md](docs/safety-and-trust.md): medical safety boundaries and trust principles.

## Near-Term Build Questions

- What is the first target platform: iOS, Android, web, or cross-platform mobile?
- Which data source comes first: manual glucose entry, report upload, glucometer photo, or voice note?
- Which model workflow owns extraction, confirmation, and uncertainty tracking?
- What storage boundary is required for PHI from day one?
- What public benchmark datasets are acceptable for the MVP?

