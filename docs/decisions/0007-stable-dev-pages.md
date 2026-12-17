# 0007 • Serve merged main from a stable Dev URL

Date: 2026-12-16. Status: accepted design; live publishing pending enablement and proof.

## Context

Per-PR aliases serve review candidates but are not a dependable URL for merged development work. The maintainer wants a stable Dev edition before adding tagged production.

## Decision

Use the root of the existing Direct Upload dev project for the latest verified main commit; keep existing per-PR aliases and separate production. Promote a verified artifact from the normal main verification push through the existing protected `pages-dev` approval. Use a separate stable enable switch. Do not deploy by a Git integration, rebuild in a credentialed job or add a credential.

## Alternatives and consequences

A second Pages project or a permanent preview alias would create a second service identity or a different URL without improving the required trust boundary. A no-review deployment would relax the [existing delivery policy](../../specs/015-verified-delivery.md); it is not part of this decision. Stable Dev may lag main when checks fail or reviews are pending. Only current main is eligible, so a backlog of earlier commits need not be deployed. See [spec 039](../../specs/039-stable-dev-deployment.md).

For a docs-only validation merge, record the main commit, source run and candidate duration. A successful candidate proves the timeout did not interrupt that run; it does not prove the deployment. Confirm the protected publish and match the live release identifier on both the standard and cache-busted Dev URLs before calling the pilot complete.

## Superseded deployment modes

Shared Dev now uses only the main-only `pages-stable-dev` environment. The reviewed `pages-dev` fallback and per-PR publishing were retired. See the [runbook](../pages-release.md) for the current path and operational cleanup.
