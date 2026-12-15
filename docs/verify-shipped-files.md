# Verify the files we ship

`npm test` builds the site, snapshots the five release files and runs the staged browser checks. This is local candidate evidence only. The existing publication path is not bound to this snapshot; leave publishing disabled until a separate release gate proves it promotes the exact verified bytes.

To test the exact output from release staging, run this after installing the repository's normal test tooling:

```sh
node scripts/browser.mjs --stage dist/release
```

Point `--stage` at the release directory itself, not its parent. Keep the release manifest outside that directory. This command neither rebuilds nor changes the candidate. It rejects extra, missing, empty or non-regular files, checks for changes during the read, uses the captured bytes for both modes, applies the staged `_headers` policy to loopback HTTP responses, then exercises the app over HTTP and opens the packaged `offline.html` with networking disabled. A passing run checks those files only; it does not check what Cloudflare actually serves. Follow [D2](debt.md) for live preview verification before launch. See [spec 017](../specs/017-test-shipped-files.md).
