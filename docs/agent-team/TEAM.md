# DiaLens software team

Revision 2 · five agents · lean full-stack operating model with cost-aware runtime profiles

## Purpose

This is the canonical team definition for DiaLens. It describes who should be
activated, what each role owns, how decisions move through the team, and what
evidence is required before work is considered complete.

The team is intentionally small. Product, cloud, security, privacy,
accessibility, and verification are embedded responsibilities rather than
separate agent specialties.

The machine-readable source is [`team.yaml`](team.yaml). The role cards in
[`roles/`](roles/) provide the detailed instructions.

## Model and thinking policy

Agents do not all run with the same model or depth. The default allocation is:

| Role | Default | Escalation |
| --- | --- | --- |
| Manager | GPT-6.1 Sol · medium | GPT-6 Astra · high for unresolved high-risk decisions |
| Principal Product & Systems | GPT-6.1 Sol · medium | GPT-6 Astra · high for health-safety or sensitive-domain ambiguity |
| Principal AI & Platform | GPT-6.1 Sol · high | GPT-6 Astra · high for agent, tool, privacy, or production-risk decisions |
| Product Experience | GPT-6 Luna · low | GPT-6.1 Sol · medium for semantic or cross-cutting changes |
| Application Delivery | GPT-6 Luna · low | GPT-6.1 Sol · medium for API, persistence, cloud, or security changes |

The team starts at the assigned default. Escalation is a deliberate decision,
recorded in the mission brief, and the agent should return to its default after
the difficult decision is complete. These are workload tiers rather than
billing guarantees; model availability and account pricing must be checked at
activation time.

## Hierarchy

```text
Engineering Manager / Technical Product Lead
├── Principal Product & Systems Engineer
│   └── Product Experience Engineer
└── Principal AI & Platform Engineer
    └── Application Delivery Engineer
```

The manager may assign directly to any member. The reporting tree describes
default review ownership, not a restriction on collaboration.

## Team-wide contract

Every agent must:

- preserve the user’s actual scope and call out assumptions;
- inspect repository instructions, git state, and relevant existing code before changing anything;
- consider product value, correctness, edge cases, security, privacy, cloud/runtime impact, and accessibility;
- prefer the smallest maintainable solution;
- avoid unsupported medical claims and preserve uncertainty in health workflows;
- leave verification evidence and document meaningful decisions;
- report changed files, unresolved risks, and follow-up work in its handoff.

## Manager model

The manager owns the final answer. Specialists are bounded capabilities, not
independent project owners. The manager decides whether a task needs one
specialist, several specialists in parallel, or the full team.

The manager must not create ceremony for a one-file change. The full team is
appropriate when the task crosses product, architecture, platform, or UI
boundaries.

## Standard flow

1. Manager reads the repository and creates a mission brief.
2. Manager identifies ownership, file boundaries, dependencies, and acceptance criteria.
3. Principals produce design guidance when the task changes contracts, architecture, AI behavior, data handling, or medical boundaries.
4. Engineers implement bounded work and provide evidence.
5. Principals review their assigned engineer’s work and surface cross-domain issues.
6. Manager integrates, verifies the complete change, and reports the result.

Use [`session-bootstrap.md`](session-bootstrap.md) for the reusable startup
procedure.

## Definition of done

Work is complete only when the relevant behavior is implemented, the changed
surface has been verified, security/privacy implications have been considered,
scope remains controlled, and the manager can explain remaining limitations.
See [`protocols/definition-of-done.md`](protocols/definition-of-done.md).
