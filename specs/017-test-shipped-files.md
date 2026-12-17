# 017: Verify the shipped static files

Status: Implemented; local and required CI verification share `npm test`.

## Need and scope

Source checks can pass while the files packaged for someone to use are incomplete or differently configured. The browser checks must work on the exact release directory without deploying or rebuilding it. They cover the hosted app over loopback HTTP under the staged security headers, using only synthetic clipboard data.

| ID     | Acceptance                                                                                                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SHIP-1 | An explicit stage contains exactly four regular, non-empty release files: `index.html`, `style.css`, `app.bundle.mjs` and `_headers`. Missing, extra, empty and non-regular files fail the check. The verifier does not modify the supplied stage, rejects changes observed during capture and uses one private snapshot. |
| SHIP-2 | The local HTTP fixture serves the packaged bytes with the policy on success and error responses read from the staged `_headers`, and rejects unsupported header rule shapes and unsafe or missing required security policy. The configuration file itself is not an HTTP asset.                                           |
| SHIP-3 | The existing Chromium clipboard, clearing and isolation scenarios run against the staged app over HTTP with its policy enforced.                                                                                                                                                                                          |

## Assumptions and open questions

The repository uses one global `/*` rule in the Cloudflare Pages [custom headers format](https://developers.cloudflare.com/pages/configuration/headers/). The test intentionally does not interpret other matching or header override rules. Local HTTP does not verify TLS, Cloudflare's effective response policies, platform-added scripts or hosting settings. The default test snapshots an allowlist of the build output; it is not proof of the current publication path or trusted immutable promotion. Keep publishing disabled pending an enforced, independently trusted gate. Preview evidence still belongs to [D2](../docs/debt.md); this check neither deploys nor closes that debt.
