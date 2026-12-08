# Gemini Agent Workspace (`docs/agents/gemini/`)

> **Purpose:** Persistent cross-agent interconnection hub for changes authored or audited by **Gemini** so other agents (Antigravity, Claude, Jules, CodeRabbit) and developers can immediately understand current state, architectural decisions, and pending deployment steps.

## Active Handoffs

- [`HANDOFF_2026-12-08.md`](./HANDOFF_2026-12-08.md) — Dec 7–8, 2026 audit & upgrade bundle (separated into 3 independent patches: 3-hour backup workflow, consumer auth suite, and Apple WWDC25/26 Liquid Glass + 3D live frontend).

## Interconnection Rules Followed

1. **Separation of Concerns:** Ops/backup workflows, authentication/schema migrations, and frontend UI/3D upgrades are kept in **separate commits/patches** so each can be reviewed, deployed, or rolled back independently.
2. **Zero Fabricated Production Data:** Live pages read directly from Railway `production` endpoints (`/health/ready`, `/api/v1/offers`, `/api/v1/auth/capabilities`) with no synthetic simulators or hardcoded mock claims.
3. **Single Linear Alembic Head:** Current migration chain ends at `e4b9a1c7d204` (`down_revision = "d7a4c2e8f103"`).
4. **Adaptive Device Performance:** Liquid Glass SVG optical lensing and WebGL2 3D cards automatically adapt to device tier (full optical refraction + 3D specular studio light on laptops/desktops; 60fps GPU-composited glass + touch-safe scrolling on phones).
