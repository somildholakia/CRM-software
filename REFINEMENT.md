# Relay CRM refinement checkpoint

The preceding release already had example accounts, a four-stage pipeline and mobile lane switching. This checkpoint adds narrowly scoped workflow and interaction changes. No authentication, remote customer data, external writes or runtime dependencies were added.

| Round | Inspected issue | Adjustment | Verification added |
| --- | --- | --- | --- |
| 1 | Filter changes rebuilt unrelated UI and regrouped the same rows for each stage | Group matched deals once; preserve KPI and saved-view DOM until corresponding records change | Same KPI and saved option nodes after search; new deal still changes KPI; pure grouping test |
| 2 | Fast typing could cause synchronous full renders for every input | Schedule one filtered render per animation frame, cancel obsolete callbacks on navigation | Mutation observer: five input events, one board update, final result wins |
| 3 | Search, stage and hidden filters made empty views hard to explain | Add a concise applied-filter summary and one clear action that keeps layout and restores focus | List remains active after clearing; search regains focus |
| 4 | Selective moves required one checkbox per deal | Add tri-state select-all for currently shown deals, discard hidden selection | Assert mixed state, all three matching rows, zero selected after switching query |
| 5 | Accidental bulk stage changes were hard to repair | Add one-step undo; only restore rows still in the moved-to stage and do not restore deleted rows | Browser verifies stage restoration and activity; stale/deleted rows tested in unit suite |
| 6 | Tasks could not be found by their associated people or company | Add search over task, deal, contact and company, with open/completed scope counts | One open and one completed task found through Dani Cho |
| 7 | Company totals gave no contact-by-contact context | Add contact summaries and separate closed from open value | Fieldwork contact count, Jules’ counts and $5,100 closed reconcile |
| 8 | Escape and Cancel silently discarded draft edits | Compare form snapshots, protect dialog close with confirmation and preserve in-progress text | Cancel discard keeps the edited text; confirmed discard restores saved version |
| 9 | Two tabs could save over each other | Reload newer local storage when idle; defer updates during forms and block stale submission | Separate pages under one browser context, both editing the same deal concurrently |
| 10 | Mobile stage navigation took multiple Tab stops and gave no directional keyboard action | Use roving focus, arrows, Home/End and stage-count announcements | 320px and 390px keyboard run verifies focus, wrap and announced count |
| 11 | Clearing filters could force a phone user back to a different lane | Keep stage strip visible and retain chosen lane when clearing filters | Touch at both sizes switches stages with a filter active and clears in place |
| 12 | Notes near the bottom of short dialogs could sit behind action buttons | Reserve scroll padding, keep controls sticky and contain scrolling in the dialog | At both phone sizes, scroll to and edit notes, confirm cancel remains in viewport |

Run `node --test test.mjs workspace.test.mjs`, then start the static content server and use `node refinement-check.cjs`; the independent `phone-check.cjs` and `browser-check.cjs` refresh the prior touch and workflow regressions.

## Plum workspace design pass

The stronger hierarchy is deliberately product-oriented: condensed Manrope headings, a single segmented metrics strip, four low-contrast lane surfaces, white deal cards, and a plum/ink navigation rail. The board remains above the fold instead of adding a hero. Inline line icons replace symbol glyphs in navigation. The local 24 KB variable Latin font is covered by the included OFL; the CSS keeps a system fallback and uses no font service. 

The mobile layout combines its utility controls with the brand row, retains a one-lane touch/keyboard board, and uses 44px minimum targets for key actions. Native dialogs, focus rings, text labels, stage labels and reduced-motion handling remain. No animations or design runtime were added.

## Mobile workspace actions

Moved the already tappable but tightly packed phone controls behind a readable **Workspace** disclosure. The 44px targets remain and labels are now at least 13.5px. Backup appears first; reset is visually separated and explains that it replaces local edits. The same desktop controls and existing confirmation/data handlers are reused, with no new storage or submission behavior. Verified 1440px desktop and true 320px/390px touch: backup contains exact saved input; cancelling reset leaves it intact; only confirmed reset restores samples. Also verified Escape/focus, correct menu persistence during the browser download click, and the deployed plum design and pipeline regressions.
