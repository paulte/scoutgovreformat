# 008 • Private vulnerability reporting

Accepted. People need a way to report a vulnerability in this public repository without publishing sensitive details in an issue or pull request.

Scope: initial reporting and handling of evidence about this repository. Out of scope: bounty commitments, a response-time guarantee, or collecting real Scout records. Assumption: a reporter can sign into GitHub with access to its private reporting feature. Open question: no alternative private channel or response SLA has been agreed.

Example: someone finds that the static page sends a synthetic marker outside the browser. They report the affected revision and synthetic reproduction through the private GitHub advisory form. They do not post a real membership export or a credential publicly.

- REPORT-1 GitHub private vulnerability reporting is enabled, and SECURITY.md links to the repository's private reporting form rather than a public issue template.
- REPORT-2 SECURITY.md tells reporters to use synthetic examples and not publish real records, credentials, or sensitive details in issues or PRs.
- REPORT-3 Validate the live GitHub setting and that the reporting form opens. Do not send a fake vulnerability report. The Node test verifies the checked-in documentation and link, not the hosted feature.
