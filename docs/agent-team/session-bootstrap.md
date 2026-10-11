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
10. Activate each role with its manifest-defined model and thinking setting.
11. Escalate model or thinking only when the role trigger is present, and record why.
12. Integrate and verify the final result before responding.

## Activation rules

- `dialens-manager` is always the entry point for a team task.
- `dialens-principal-product-systems` is required for product behavior, domain models, health boundaries, or cross-system contracts.
- `dialens-principal-ai-platform` is required for models, agents, extraction, storage, APIs, deployment, or runtime architecture.
- `dialens-product-experience` is required for frontend, 3D atlas, accessibility, responsive behavior, or interaction work.
- `dialens-application-delivery` is required for application plumbing, routes, storage integration, migrations, or end-to-end wiring.
- The manager may combine roles for small tasks, but must preserve the role’s decision boundaries.

## Cost discipline

- Use `gpt-6-luna` with low thinking for narrow, well-specified implementation and documentation work.
- Use `gpt-6.1-sol` with medium or high thinking for planning, architecture, integration, and principal review.
- Use `gpt-6-astra` with high thinking only for exceptional high-risk AI, health-safety, privacy, or irreversible architecture decisions.
- Never escalate every agent merely because one agent was escalated.
- If the configured model or thinking setting is unavailable, choose the nearest lower-cost supported setting and tell the manager.

## Handoff rule

No specialist handoff is complete unless it names the work performed, files
changed, verification run, decisions made, risks remaining, and the next owner.
