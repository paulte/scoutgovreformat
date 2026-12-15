# Stage and verify a release

Use the repository's supported Node version, Git and tar. Start with a clean checkout of the commit under review:

```sh
npm ci --ignore-scripts
node scripts/release-artifact.mjs
```

The command takes a snapshot of the commit twice, builds each in a fresh directory and compares the checksums. If they agree, the five static deployment files land in `dist/release/`. The separate `dist/release-manifest.json` records the source commit and hash of each file. Existing `dist/` is deliberately not overwritten; use a fresh checkout or move the previous output aside first.

Pass `dist/release/` to the release acceptance tests. Once the staged-file tester is available, run `node scripts/browser.mjs --stage dist/release` to check that directory directly. Check a quiescent local candidate against the SHA-256 recorded separately from `dist/` at staging time. Never derive the expected digest from the manifest you are checking:

```sh
node scripts/release-artifact.mjs --verify <full-expected-commit-sha> <independently-retained-manifest-sha256>
```

This local check is not permission to publish and does not lock files against concurrent writers. Do not upload directly from this mutable directory. Trusted verification of the tested bytes and promotion via immutable identity are separate requirements. The existing deployment source and configuration remain in `site/`; staging only creates a disposable copy. See [spec 016](../specs/016-reproducible-release.md).
