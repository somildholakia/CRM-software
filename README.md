# Relay CRM

A self-contained, interactive sales workspace demo for Dyvona. Includes a four-stage pipeline, search and stage filter, aggregate metrics, a top-proposal briefing, a sortable board or table view, deal creation/editing/deletion, an activity timeline, and contacts derived from deals.

All sample records are fictional. Changes persist in the current browser only and can be reset from the sidebar. The demo does not implement user accounts, shared storage, integrations or team permissions. Do not enter real contact data.

## Run locally

```sh
python3 -m http.server 8140
```

Open http://localhost:8140. Static hosting needs no build command; serve the repository root. Run `node --test test.mjs` for data and filtering checks.
