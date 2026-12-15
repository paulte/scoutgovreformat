# 010 • Local testing and preview guide

## User need

A contributor opening the repository in VS Code should be able to reproduce the required pre-merge checks and preview both editions without deploying or using real records.

## Scope and assumptions

Document the existing workflow on supported macOS and Linux machines with the prerequisites in the README. VS Code is optional; any terminal at the repository root works. A manual HTTP preview requires Python 3; the shared test suite does not. This is a documentation change, with no new runtime behavior, hosting, permissions or costs.

## Example

On a clean clone, install the locked tools, run the full suite, and look for successful local HTTP and disconnected HTML checks. Start the optional loopback preview and use the app's built-in sample: a search for `Bristol` leaves two rows; clearing hides the table. If port 8181 is occupied, reuse a known preview or start this app on another free port, such as 8182.

## Acceptance criteria

- GUIDE-1: The README gives the working directory, prerequisites and exact setup and test commands used by the required verify job. It separates one-time setup from the command run after edits and shows both expected browser success messages.
- GUIDE-2: The README gives a loopback-only preview command, a synthetic smoke test, a safe recovery for a busy port and a clean shutdown. It does not advise killing an unrelated process or exposing the server to the network.
- GUIDE-3: The README shows how to regenerate and open the disconnected edition, identifies that output as generated and distinguishes synthetic test inputs from sensitive data.

## Open questions and evidence

None for this documentation scope. Hosted preview and other browsers are outside this change; see [shared verification](009-shared-verification.md) and [D2](../docs/debt.md). This guide does not change or close existing debt. Use the PR's required verify run as execution evidence for the shared commands.
