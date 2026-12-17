---
name: n8n-automation
description: LendLoop's n8n conventions. Use when building, exporting, or debugging n8n workflows, their Docker setup, or the signed calls between n8n and Convex.
---

# n8n automation

The payloads, signature, and endpoints are in `docs/ARCHITECTURE.md`.

## Prove signing first

n8n's access to secrets differs between versions, so test this before building any workflow:

1. Pin the n8n image to an exact version and read its docs for the Crypto node, Webhook raw body, and Code node limits.
2. Build a throwaway workflow that verifies one signed request and signs one request, with the secret held in an **n8n credential**.
3. Confirm the exported JSON does not contain the secret.

If that version cannot do HMAC from a credential, stop and show the user the options. Putting the secret in a node field or in Code would break a project requirement.

## Workflows

| File | Flow |
| --- | --- |
| `request-notification.json` | Webhook → verify → claim → send email → complete |
| `overdue-reminders.json` | Daily schedule or manual → signed fetch → per loan: claim → send email → complete |
| `error-handler.json` | Error trigger → signed report to Convex |

- Verify against the raw body. Re-serialized JSON can produce different bytes.
- Respond 401 to a bad signature. Respond 200 once the event is claimed or already handled.
- Continue to the email node only when `claimed` is true.
- HTTP and email nodes retry 3 times with a wait. If the email still fails, record `failed`, then let the run fail so the error workflow fires.
- One loan's failure must not stop the remaining reminders.
- Both main workflows name `error-handler` as their error workflow. n8n fires it for production runs only, so test it with an active workflow.
- Keep the Convex base URL in one "Config" node. From Docker, the host is `host.docker.internal`.
- Set the workflow timezone to match `COMMUNITY_TIMEZONE`.
- Name nodes by what they do: "Claim event", not "HTTP Request 2".

## Export

1. Export with the n8n CLI to `n8n/workflows/`, keeping workflow ids stable so the error workflow link survives import.
2. Remove pinned data, which can contain real emails.
3. Search the files for each secret's value and for email addresses. Both searches must find nothing.
4. Import into an empty n8n and run each workflow once.
