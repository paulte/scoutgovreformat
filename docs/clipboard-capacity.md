# Clipboard capacity check

Run from a clean checkout on the machine you want to measure. Follow the [normal setup](../README.md) to install the locked tools and Playwright Chromium, then run:

```sh
node build.mjs
node scripts/benchmark-clipboard.mjs
```

The benchmark opens the shipped app on a local HTTP server with the staged privacy headers, dispatches a synthetic HTML clipboard event on the paste box, which automatically starts inspection. It checks the app's four outcomes from [spec 021](../specs/021-clipboard-capacity.md). The long-input cases use trailing whitespace to isolate code-unit accounting from the cell cap. Those cases do not represent the worst possible amount of markup. There are no real member records.

Report the generated code-unit count, paste-to-result time, and maximum animation-frame gap. The gap is a main-thread responsiveness proxy, not attributable to any one task; background scheduling and device load affect it. It excludes transfer of the fixture into Chromium and starts immediately before dispatching the paste event. Renderer and worker heap peaks are not captured. Repeat on a quiet machine and record OS, CPU, RAM and browser version. Run the same procedure on the slowest intended device before increasing limits. If it shows sustained long gaps, profile worker result cloning and preview rendering separately before changing the implementation.

The required `npm test` browser suite runs the same four CAP-1/2 outcomes against the staged hosted app, without collecting or asserting timing. The fixtures are anchored to the published limits, independently of production configuration. The everyday browser suite separately verifies the deadline by advancing the clock with a stalled test worker and asserting that it is terminated and shows an error. The timing benchmark does not substitute for that test.

## Parser-only baseline

One Linux x86-64 run using Node 24.24.0 parsed and modelled 6,943 synthetic rows (249,989 cells, including both header rows) in about 1.2 seconds. It rejected the first over-cell-cap fixture in about 0.27 seconds, accepted the padded four-row input immediately below the code-unit cap in about 0.32 seconds and rejected the over-limit input immediately. These observations are parser/model measurements only, not browser UI or memory measurements.

## Historical browser baseline

On Linux x86-64 with Node 24.24.0 and headless Chromium 143.0.7499.0 (override `BENCH_CHROMIUM`), one run produced:

The observations below predate automatic inspection and measured from the former Inspect click; rerun the current benchmark for paste-to-result timings.

| Synthetic case        | Outcome  | Former Inspect click to observed result | Maximum frame gap |
| --------------------- | -------- | --------------------------------------: | ----------------: |
| 249,989 cells         | Accepted |                                  874 ms |             17 ms |
| 250,025 cells         | Rejected |                                  309 ms |             17 ms |
| 12,582,911 code units | Accepted |                                  360 ms |             27 ms |
| 12,582,913 code units | Rejected |                                    1 ms |              1 ms |

These measurements predate retirement of the disconnected build. They are individual observations, not targets or guarantees. No cap or parser changes were needed for these cases on this host. D1 remains open for slower supported hardware and heavier realistic markup.
