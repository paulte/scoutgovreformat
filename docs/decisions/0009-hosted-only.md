# 0009 • One hosted app

Accepted 2026-12-17. Supersedes the distribution choice in [decision 0002](0002-privacy.md).

All volunteers use the same hosted page for their reports. A second app copy would create another distribution and testing path without changing the paste-only privacy boundary. Stop shipping the standalone HTML file; previously obtained copies are outside this change.

The hosted page remains a static app with no server-side processing or telemetry. Pasted records and derived data stay in tab or dedicated worker memory. Enforce the same CSP and response headers, and test the exact hosted assets with synthetic paste, clearing and isolation checks before release. The local HTTP preview is for contributors and uses synthetic data only.
