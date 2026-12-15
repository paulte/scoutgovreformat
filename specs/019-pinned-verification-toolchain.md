# 019 Pinned verification toolchain

Scope: the runtime and clean development verification for the static app, satisfying the setup portion of [DELIVERY-4](015-verified-delivery.md). No publication, application behavior, protected-branch settings, or formatter write-back changes.

| ID | Acceptance |
| --- | --- |
| TOOLCHAIN-1 | One tracked exact Node pin serves local and CI; the actual verification runtime matches it. |
| TOOLCHAIN-2 | Clean verification rejects a different runtime or a floating pin before installing dependencies. |
| TOOLCHAIN-3 | Linux and macOS hosted verification use the same fresh lockfile install, pinned and checksum-verified tooling setup, and shared test command used locally. Record the actual runner evidence per PR, not all possible OS/CPU combinations. |

The Ubuntu job remains the existing required `verify` check. macOS uses one standard public runner for an additional clean setup and suite check; this does not automatically add another required status or claim support was tested on every architecture. The npm bundled with the selected Node distribution installs exact locked dependencies. Automating actionlint release digest updates remains separate debt. Formatting is check-only in CI by policy; see [DEV-4](003-development-workflow.md).
