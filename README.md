# Relay CRM

A client-facing Dyvona demo. All records are fictional and stay in the current browser. No accounts, shared storage, integrations, or real contact data are used.

## What to try

1. Assign a deal to a demo owner and filter by owner.
2. Mark urgent work High and combine priority with stage or owner filters.
3. Edit private, browser-local deal notes with a character count.
4. Name and restore a saved pipeline view with filters, sort order, and layout.
5. Switch to List, select deals, and move them together to a stage.
6. Create, edit, complete, reopen, and delete follow-up tasks connected to deals.
7. Check the header link for due-today and overdue follow-up counts.
8. Browse companies, see account totals and contacts, and open a related deal.
9. Review the weighted forecast with explicit assumptions per stage.
10. Download a versioned JSON backup or validate and confirm restoration in the same browser.

The four-stage pipeline, contacts, activity, keyboard controls, reset, and proposal shortcut remain. V1 browser data upgrades without losing deals. Deleting a deal explains and removes linked tasks, keeping backups internally consistent.

## Run and verify

```sh
python3 -m http.server 8142
node --test test.mjs workspace.test.mjs
```

Optional Playwright browser suite (with Playwright installed in your environment): `node browser-check.cjs`. By default it verifies the local static server above; use `TEST_URL` for another demo URL, `CHROMIUM_EXECUTABLE` for an available Chromium binary, and `TEST_SCREENSHOT` for a 1440×900 JPEG. Tests use isolated browser contexts and synthetic records. The deployment serves the root directly without a build.

## Improvement and acceptance passes

| Pass | Result | Evidence |
| --- | --- | --- |
| 1. Visual hierarchy | Redesigned palette, metrics and sticky desktop navigation | Four stage lanes; genuine 1440×900 capture |
| 2. Filters and views | Composable fields and named persistence | Restore owner and priority across a reload |
| 3. Record editing | Bounded plain-text notes and visible character count | Save, reopen and compare the exact text |
| 4. Batch operations | Selection follows visible rows; no-op moves disabled | Move two selected deals and inspect activity |
| 5. Task progress | Explicit open/completed views and counts | Create, complete, reopen; live due count updates |
| 6. Account drill-down | Search keeps complete account aggregates visible | Find by contact, open linked opportunity, return to list |
| 7. Forecast | Native meters and openly stated assumptions | Validate the weighted amount and four labeled stages |
| 8. Backup safety | Schema, size and reference checks before confirmation | Round trip, malformed rejection, cancel and restore |
| 9. Data integrity | Linked-task deletion and V1 migration | Confirm linked deletion, reload; test saved V1 conversion |
| 10. Mobile and keyboard | Compact controls, visible focus and skip navigation | 390px viewport, no document overflow or runtime errors |
