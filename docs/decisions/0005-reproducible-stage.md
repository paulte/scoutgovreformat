# 0005 • Stage a reproducible static release candidate

- **Date:** 2026-12-15
- **Status:** Proposed
- **Context:** Generated files could drift between verification and deployment; a working checkout may contain unrelated content.
- **Options:** Publish directly from the checkout, build one staged copy, or compare two clean builds of the same commit and stage one allowlisted copy.
- **Decision:** Compare two builds under the same locked toolchain and keep the manifest outside the staged files. Require a separately retained digest for local integrity checks.
- **Rationale:** Detect nondeterministic output and unexpected files without modifying `site/` or enabling deployment.
- **Consequences:** Builds run twice when staging. Local checks do not establish an immutable hand-off, hosted privacy, or authorization to publish; those remain separate work.
