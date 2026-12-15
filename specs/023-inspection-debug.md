# 023 • Explain inspection without exposing records

Users need to see which structural checks ran and what they established. This does not determine eligibility or whether the source is accurate.

- DEBUG-1 Start disabled with an empty hidden panel. Enable explicitly on the front page. Disable immediately erases history and stops recording. Clear and page lifecycle resets also turn it off. Keep at most 50 lines in the page.
- DEBUG-2 Prefix every line with a UTC ISO timestamp including milliseconds and INFO. Show fixed action and result messages only. Never include input, field names from input, IDs, counts, searches, exception text or raw errors. No console, storage, export or transmission.
- DEBUG-3 Report receipt, inspection, input limits, validated structure, model creation, verified row coverage and rendered preview. On failure show the failed stage without claiming success. Preserve normal inspection behavior with diagnostics off.
- DEBUG-4 In both modes the worker checks that every source row has one role observation in order and appears exactly once in the correct person's index or the unlinked list. For example, two rows for 007 and one blank number give two links and one unlinked row. Reject corrupt indexes before preview.

Assume Clear ends a debug session. New pastes keep the toggle state. See [the model](014-scouts-input-model.md) for unresolved interpretation questions.
