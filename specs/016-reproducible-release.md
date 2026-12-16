# 016 • Stage one reproducible release

## Need and scope

Produce one inspectable local release from a reviewed commit. Do not publish, create credentials, change pipelines or change the app's privacy boundary. This implements the reproducibility and local integrity portion of DELIVERY-1. It does not itself implement immutable promotion or DELIVERY-2; the guarded [GitHub Actions release flow](../docs/pages-release.md) consumes its output. See [decision 0005](../docs/decisions/0005-reproducible-stage.md).

## Acceptance criteria

- ARTIFACT-1: Start from a clean checkout with locked dependencies installed. Reconstruct the same commit into two fresh source directories and build into two empty output directories. Both builds use the same trusted installed tools. Compare each file byte-for-byte by SHA-256 and refuse to stage a mismatch.
- ARTIFACT-2: Stage only `index.html`, `style.css`, `app.bundle.mjs`, `offline.html` and `_headers` in `dist/release/`. Do not include source modules, fixtures, lockfiles, secrets, symlinks or unrelated working files. Do not overwrite an existing output folder.
- ARTIFACT-3: Write a deterministic `dist/release-manifest.json` outside the publishable directory. Include the full source commit, ordered paths, byte counts and SHA-256. Require an independently retained manifest digest as well as the expected commit. Reject extra or missing files, changed bytes, and even a matching replacement manifest for the same commit. A failed staging attempt removes only its newly created output.
- ARTIFACT-4: Run the artifact tests in the shared local/CI suite. Demonstrate reproducibility with fresh directories and negative cases for drift, dirty input and unapproved contents. No upload, real records, credentials or paid resources are necessary.

Example: a developer builds an artifact from a clean checkout, records its commit and manifest, passes the staged files to acceptance tests, and checks the candidate against the independently retained digest; no upload occurs.

## Assumptions and open work

The build uses the documented Node version and dependencies installed with `npm ci --ignore-scripts`. Two local builds prove stability under that toolchain; they do not prove identical bytes across all operating systems and tool versions. The local check assumes exclusive access to the staging directory. It does not attest or lock bytes for a later consumer. The protected GitHub dev workflow separately carries the manifest SHA-256 and run-bound immutable artifact ID. Its release job verifies the downloaded artifact against these values and the source commit before it enables deployment. Live environment approval and HTTPS checks remain to be demonstrated. Roll back by selecting the previously verified artifact, not by treating the currently staged folder as production. Publication and Cloudflare preview verification stay separate and are not enabled here.
