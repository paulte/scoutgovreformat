# 022: Refresh actionlint integrity pins together

## Need and scope

A maintainer needs to refresh the actionlint version and all supported archive hashes together, including the platforms not used by the default Linux verify job. Today a Renovate proposal only changes the version, so do not auto-merge it. This is a manual, credential-free maintainer tool; it does not execute downloaded release assets, change CI privileges or let the bot write.

| ID           | Acceptance criterion                                                                                                                                                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACTIONLINT-1 | Read a public stable release by exact version from the official rhysd/actionlint GitHub release API. Independently hash the four named release archives and match all four against their official metadata. Update the version and all four pins in a single replacement of the setup script. |
| ACTIONLINT-2 | Reject malformed versions, wrong release identity, missing/duplicate digests, or altered archive bytes before writing. Reject unexpected setup layout.                                                                                                                                        |

Example: from a reviewed checkout run `node scripts/refresh-actionlint.mjs 1.7.12`, inspect the diff, then run fresh setup and the shared suite.

Assumptions: the maintainer trusts the official upstream and GitHub release metadata; hash matching does not verify publisher intent or replace review. The command rejects a simultaneous refresh via a checkout-local lock. If interrupted and a stale lock remains, confirm no refresh is running before removing the empty scripts/.actionlint-refresh.lock directory. Do not concurrently edit setup.sh by hand. Open: bot-side refresh without added privilege, and full setup/shared-suite proof on all four host targets. [D8](../docs/debt.md) remains open.
