# 0003 • Run the same tests locally and before merge

Accepted 2026-12-15

Developers and AI contributors need to reproduce a failed PR check without pushing another commit. Separate CI and developer test lists can drift. Maintain one required command, `npm test`, and run it unchanged in the protected `verify` job on every PR. A missing prerequisite or failed test must fail the check. No silent skips, real records, deployment credentials or paid test services.

New automated checks must be reachable from that command. A focused local run helps debugging but cannot replace the complete suite. Setup can vary by operating system. Lock dependencies, verify downloaded tools and test the built app over HTTP with the staged privacy headers. GitHub permissions, branch settings and deployment remain separate operational controls.

The trade-off is a browser download and longer local checks. Chromium gives repeatable coverage for both editions, and focused WebKit coverage runs in the required Linux gate. The separate macOS smoke provides an additional OS check without gating merges or deployments. This does not establish compatibility with all browsers or verify a future hosting configuration.
