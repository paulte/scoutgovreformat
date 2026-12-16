# Spec 034: Compact list styling

[S1] Use a quiet, light, compact work surface: single-line desktop header when it fits, neutral separators, clear hierarchy and readable paste and optional debug controls. At narrow widths controls wrap and primary interactive controls remain at least 44 CSS pixels tall.

[S2] The governance timeline keeps a native table, sticky headings, a compact wrapping toolbar and its own horizontal scrolling region. The page itself does not scroll horizontally. Required labels, sorting, filtering, keyboard navigation and reporting decisions remain the timeline feature’s responsibility.

[S3] Use restrained red, orange and green backgrounds for the timeline’s corresponding urgency hooks and leave unclassified rows neutral. Continue displaying Due Window text independently of colour. Use a visible keyboard-focus outline and dark, readable text on all surfaces.

[S4] Keep the same local-only build and shipped-file contract. The [Linear list reference](https://linear.app/docs/display-options) informs density and hierarchy only; no external font, asset, request or dependency is introduced.

## Verification

- `test/list-skin.test.mjs` checks built offline chrome, keyboard focus, target sizing and page width at 390px and 1440px (S1, S3, S4).
- The same test mounts inert synthetic timeline HTML to check internal scrolling, sticky headings and semantic row tint contrast without waiting for the independent timeline implementation (S2, S3). This does not verify the timeline’s runtime implementation.
