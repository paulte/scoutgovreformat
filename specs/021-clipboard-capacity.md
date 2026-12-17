# 021: Measure clipboard capacity on target devices

**Status:** Measurement harness; D1 remains open.

A volunteer with a large export needs to know whether Inspect completes without an extended freeze, and gets a useful error when the selection exceeds a limit. The benchmark uses synthetic identities and the built hosted app over loopback HTTP. Assume one foreground Chromium tab, no other work in that browser context, and the staged assets. It measures paste to visible result and the longest observed main-thread animation-frame gap; it does not measure system or worker memory or guarantee a result across devices.

| ID    | Acceptance                                                                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| CAP-1 | The real paste handler accepts 249,989 real fixture cells and a second fixture one code unit below the input limit.                                 |
| CAP-2 | The same entry point rejects 250,025 cells and a paste one code unit over the input limit, with distinct user-facing errors.                        |
| CAP-3 | Report observed elapsed time and frame gaps without requiring machine-specific thresholds in CI. Retain the existing inspection deadline unchanged. |

Required `npm test` runs CAP-1 and CAP-2 through the staged app in Chromium without measuring performance. Fixtures use fixed published limits of 250,000 cells and 12,582,912 code units, and required verification checks that the production configuration still matches both. CAP-3 timing remains opt-in; required browser verification separately tests the existing worker deadline.

Run the benchmark on the slowest supported device and representative export shapes before increasing a limit. Decide an acceptable frame-gap target with the owner before using measurements to change rendering or other main-thread work. See the [runbook](../docs/clipboard-capacity.md).
