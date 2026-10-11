# Session bootstrap

Use this procedure whenever the user asks to activate the DiaLens team or the
task is broad enough to cross role boundaries.

## Manager startup

1. Read the root `AGENTS.md`.
2. Read `docs/agent-team/TEAM.md` and `team.yaml`.
3. Inspect the current branch, working tree, recent commits, and relevant project docs.
4. State the user outcome in one sentence.
5. Create a mission brief using `templates/mission-brief.md`.
6. Decide which role cards are needed; do not activate every role by default.
7. Split work by ownership and non-overlapping file boundaries.
8. Require structured handoffs using `templates/handoff.md`.
9. Have principals review implementation in their domains.
10. Integrate and verify the final result before responding.

## Activation rules

- `dialens-manager` is always the entry point for a team task.
- `dialens-principal-product-systems` is required for product behavior, domain models, health boundaries, or cross-system contracts.
- `dialens-principal-ai-platform` is required for models, agents, extraction, storage, APIs, deployment, or runtime architecture.
- `dialens-product-experience` is required for frontend, 3D atlas, accessibility, responsive behavior, or interaction work.
- `dialens-application-delivery` is required for application plumbing, routes, storage integration, migrations, or end-to-end wiring.
- The manager may combine roles for small tasks, but must preserve the role’s decision boundaries.

## Handoff rule

No specialist handoff is complete unless it names the work performed, files
changed, verification run, decisions made, risks remaining, and the next owner.
