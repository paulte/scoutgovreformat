# Stage and verify a release

Use the repository's supported Node version, Git and tar. Start with a clean checkout of the commit under review:

```sh
npm ci --ignore-scripts
node scripts/release-artifact.mjs
```

The command takes a snapshot of the commit twice, builds each in a fresh directory and compares the checksums. If they agree, the five static deployment files land in `dist/release/`. The separate `dist/release-manifest.json` records the source commit and hash of each file. Existing `dist/` is deliberately not overwritten; use a fresh checkout or move the previous output aside first.

Pass `dist/release/` to the release acceptance tests. Run `node scripts/browser.mjs --stage dist/release` to check that directory directly. Check a quiescent local candidate against the SHA-256 recorded separately from `dist/` at staging time. Never derive the expected digest from the manifest you are checking:

```sh
node scripts/release-artifact.mjs --verify <full-expected-commit-sha> <independently-retained-manifest-sha256>
```

This local check is not permission to publish and does not lock files against concurrent writers. Do not upload directly from this mutable directory. The [GitHub release workflow](pages-release.md) records the independently measured manifest hash after browser verification, uploads the exact candidate with an immutable artifact ID, and checks both again before promotion. The build inputs remain in `site/`; deploy only the verified `dist/release/` checkout-free bundle. See [spec 016](../specs/016-reproducible-release.md).
