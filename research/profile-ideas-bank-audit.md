# Review of the 1,000-idea profile bank

## What the bank contains

The CSV has 1,000 rows arranged as **20 areas × 5 targets × 10 reusable actions**. The rows are distinct text combinations, not 1,000 independent product requirements. Its source-basis field is repeated by area rather than tied to individual rows, and the bank has no per-row priority, acceptance test, or evidence that each change would improve hiring outcomes. Treat it as a candidate matrix—not a checklist to implement wholesale.

The deployed baseline was fetched from [the portfolio site](https://amdeep.github.io/AmDeep/) after [PR #5](https://github.com/AmDeep/AmDeep/pull/5) merged. Its main-branch validation and refresh/deploy workflows both succeeded:

- [Profile validation](https://github.com/AmDeep/AmDeep/actions/runs/46217350596)
- [Profile refresh and Pages deployment](https://github.com/AmDeep/AmDeep/actions/runs/46217350573)

## Applied in this update

- Project filters serialize to `area` and `proof` URL parameters; a copied filtered-view link restores both selections.
- Project case-study links use a `case` parameter and open the matching detail view directly.
- Browser Back closes a case study opened from the page; Forward can restore it.
- Filter chips show result counts in context, keep the other facet applied, and offer an always-visible reset when a filter is active.
- The selected-work section announces the current result count and offers a one-click filtered-view link.
- Case studies have previous/next controls and a position indicator, so readers can browse without closing the dialog.
- Readers can select up to three case studies for an animated side-by-side comparison of documented scope, evidence, signals, and limits. It is not a ranking.
- Tests cover filter restoration and counts, case-study deep links, case navigation, browser history, and the comparison limit.

These are focused additions to the existing eight case studies, evidence filters, keyboard palette, reduced-motion handling, project dialogs, snapshot labels, and generated GitHub profile visuals. No runtime dependency was added.

The CSV now labels seven ideas as live from PR #5 and five matching bank entries as implemented in this follow-up, pending review. The comparison tray and previous/next case navigation are additional features beyond the original matrix. The other 988 rows remain explicitly marked as candidates; many are repeated action patterns across targets, not separate features to ship.

## Disposition by area

| Bank area | Review disposition |
|---|---|
| Positioning and focus | Keep the evidence-led introduction; role-specific wording needs a target role rather than guessed titles. |
| GitHub profile README | Already concise and linked to the richer site; avoid extra counters and badges that add noise. |
| Project curation | Eight case studies are live; add another only when repository evidence and individual contribution support it. |
| Case-study narrative | Current studies expose scope, design, reviewable proof, and limitations; do not invent impact or attribution. |
| Project cards and visual hierarchy | Existing cards already carry category, summary, evidence signals, and links; the new result count clarifies filtering. |
| Reproducibility and proof | Preserve repository-backed commands and boundaries; do not publish unrun benchmarks or simulated results as measurements. |
| Dynamic metric semantics | Keep repository scope, windows, definitions, and snapshot language visible; these are not real-time or impact metrics. |
| Freshness and API resilience | The scheduled snapshot and timestamp are in place; keep stale data distinguishable and do not promise instant refresh. |
| Navigation and search | Applied shareable case-study URLs and browser history behavior; the existing command palette and mobile navigation remain. |
| Evidence filters and exploration | Applied URL restoration, copyable filter state, and an accessible result count to the existing composable filters. |
| Motion and animation | Existing short transitions, pause control, and reduced-motion support are sufficient; more motion would not add proof. |
| Accessibility | Added a polite result-count announcement; this is not a full WCAG audit or a substitute for manual keyboard and screen-reader checks. |
| Responsive layout | Existing CSS supports wrapping and narrow layouts; do not claim device-level verification until tested in real browsers. |
| Visual explanation | Keep diagrams tied to actual repository behavior; illustrative art must not imply live telemetry. |
| Hiring-manager journey | Existing project proof and direct contact link provide a clear path; no design can guarantee interviews or offers. |
| Performance and loading | Charts are already lazy-loaded; measure a budget before adding animation or packages. |
| Search and social metadata | Existing build checks cover canonical, social image, structured data, robots, and sitemap. |
| Test coverage | Unit, build, and static-site checks exist; browser-level accessibility testing remains a candidate, not a claimed result. |
| CI and Pages delivery | The merged baseline is live; this update still needs its own review, merge, and successful Pages run before publication. |
| Privacy, security, and maintenance | Keep credentials server-side and avoid analytics or third-party widgets without a clear need. |

## Not applied as public features

Rows that repeat existing behavior, depend on private job preferences, require unverified contribution or impact data, or propose extra decoration remain candidates. Applying every phrase would turn a generated matrix into a bloated interface and create pressure to make claims the repositories do not support. The profile should stay focused on inspectable work.
