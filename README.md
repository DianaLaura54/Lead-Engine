# Lead Engine

A serverless lead-automation pipeline built entirely on **Google Apps Script**. A new lead lands in a Google Sheet and is automatically synced to a CRM, announced to the sales team on Slack, welcomed by email, and booked for a follow-up call — with every record archived to Drive.

No servers, no hosting bill. The Google Sheet *is* the database and the Apps Script project *is* the backend.

---

## What it does

```
                         ┌─────────────────────────────┐
   New lead row  ─────▶  │   Apps Script (the glue)    │
   (form / paste /       │   processNewLeads()         │
    API append)          └──────────────┬──────────────┘
                                         │
        ┌────────────────┬──────────────┼───────────────┬────────────────┐
        ▼                ▼              ▼               ▼                ▼
   ┌─────────┐     ┌───────────┐  ┌──────────┐   ┌────────────┐   ┌──────────┐
   │  CRM    │     │  Slack    │  │  Gmail   │   │ Calendar   │   │  Drive   │
   │ upsert  │     │ alert     │  │ welcome  │   │ follow-up  │   │ archive  │
   │ contact │     │ (Block    │  │ email    │   │ event +    │   │ JSON     │
   │         │     │  Kit)     │  │          │   │ reminder   │   │ record   │
   └─────────┘     └───────────┘  └──────────┘   └────────────┘   └──────────┘
        │
        └──▶ writes CRM ID + "Synced" status back to the sheet (idempotent)
```

Every lead with a deal value at or above the configured threshold triggers a **priority Slack alert** so the team can jump on the high-value ones first.

## Repository layout

| File | Responsibility |
|------|----------------|
| `appsscript.json` | Manifest + OAuth scopes |
| `Config.gs` | Central config; secrets read from Script Properties |
| `Leads.gs` | Orchestration — the pipeline that runs per lead |
| `SheetService.gs` | Read/write the sheet by header name (no brittle column letters) |
| `CrmService.gs` | CRM integration (HubSpot reference; swappable) |
| `SlackService.gs` | Slack via Incoming Webhook + optional Web API |
| `GoogleServices.gs` | Gmail, Calendar, and Drive integrations |
| `Triggers.gs` | Time-driven trigger + custom in-sheet menu |

## Setup (about 10 minutes)

1. **Create the project.** Open a new Google Sheet → *Extensions ▸ Apps Script*. Paste each `.gs` file in as a separate file, and replace the manifest under *Project Settings ▸ Show "appsscript.json"*.
2. **Add your secrets.** Open `Config.gs`, edit `setupScriptProperties()` with your own values, run it once, then blank the literals back out (they now live safely in Script Properties).
   - `CRM_TOKEN` — a HubSpot private-app token (free tier works).
   - `SLACK_WEBHOOK` — an [Incoming Webhook](https://api.slack.com/messaging/webhooks) URL.
   - *(optional)* `SLACK_BOT_TOKEN` + `SLACK_CHANNEL` for the richer Web API path.
3. **Authorize.** Reload the sheet → the **Lead Engine** menu appears → *Install / refresh triggers*. Approve the OAuth scopes when prompted.
4. **Test it.** *Lead Engine ▸ Send test Slack message*, then *Seed sample lead* → *Process new leads now*.

That's it — from then on the time-driven trigger picks up new leads every five minutes.

## Design notes

- **Idempotent by construction.** A row is only processed when its `Status` is empty or `New`, and is flipped to `Synced` with a CRM ID on success. Re-running never double-creates contacts or re-sends email.
- **Secrets stay out of code.** Tokens live in Script Properties, never in the source.
- **CRM is swappable.** Everything CRM-specific is behind `CrmService.upsertContact(lead) → id`. Point it at Salesforce, Pipedrive, or Zoho by editing one file.
- **Operator-friendly.** The custom menu lets a non-technical teammate run, test, and seed without ever opening the editor.
- **Failure is visible.** Errors are written back to the row *and* posted to Slack, so nothing fails silently.

## Skills demonstrated

- Google Apps Script (V8 runtime, installable + simple triggers, custom UI)
- Google Sheets as a data source with header-driven I/O
- Google services: Gmail, Calendar, Drive
- REST CRM integration with search-then-upsert and proper auth handling
- Slack Block Kit messaging via both Incoming Webhooks and the Web API
- Secrets management, idempotency, and graceful error handling

## Possible extensions

- Swap the manual sheet entry for a Google Form (`onFormSubmit` trigger).
- Add lead scoring and route different tiers to different Slack channels.
- Push a daily digest of new leads to Slack on a separate time trigger.
- Mirror the archive to BigQuery for reporting.
