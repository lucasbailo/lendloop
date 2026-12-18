# n8n workflows

n8n sends LendLoop's emails. Convex decides what to send and records every result; n8n verifies, claims, sends, and reports back. The contract is in [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md#convex-and-n8n).

| File | What it does |
| --- | --- |
| [`request-notification.json`](workflows/request-notification.json) | Receives each loan event from Convex, checks its signature, claims it, sends the email, and records `sent` or `failed` |
| [`overdue-reminders.json`](workflows/overdue-reminders.json) | Every day at 9:00 in the community time zone, or by hand, fetches overdue loans and sends one reminder per loan |
| [`error-handler.json`](workflows/error-handler.json) | Reports any failed run of the two workflows above to Convex |

The workflows target n8n **2.49.9**, the version pinned in [`docker-compose.yml`](../docker-compose.yml).

## Set up

With n8n running (`docker compose --env-file .env.docker up -d`) and `npx convex dev` running:

```bash
npm run n8n:setup
```

[`scripts/n8n-setup.mjs`](../scripts/n8n-setup.mjs) does the whole setup:

1. Creates the two HMAC secrets if Convex does not have them yet, and sets them in Convex with `N8N_WEBHOOK_URL`.
2. Creates the three n8n credentials below with the same secrets.
3. Imports the three workflows and publishes them.

The secrets go from memory to Convex and to n8n. They are never written to a file in the repository. Running the script again keeps the existing secrets.

## Credentials

The workflows refer to these credentials by id, so the script creates them with fixed ids.

| Name | Type | Holds | Used by |
| --- | --- | --- | --- |
| LendLoop: Convex to n8n (HMAC) | Crypto | `CONVEX_TO_N8N_SECRET` | "Compute expected signature", to verify events from Convex |
| LendLoop: n8n to Convex (HMAC) | Crypto | `N8N_TO_CONVEX_SECRET` | Every "Sign …" node, to sign calls to Convex |
| Mailpit (local SMTP) | SMTP | `mailpit:1025`, no login | "Send email" |

Each direction has its own secret, so one leaked secret does not open both. n8n encrypts stored credentials with `N8N_ENCRYPTION_KEY` from `.env.docker`. Code nodes cannot read environment variables (`N8N_BLOCK_ENV_ACCESS_IN_NODE`), so the only way to the secrets is through these credentials.

### Setting them up by hand

If you prefer the n8n editor at http://localhost:5678:

1. Create two **Crypto** credentials with the names above, and put each secret in **Hmac Secret**. Read them with `npx convex env get CONVEX_TO_N8N_SECRET` and `npx convex env get N8N_TO_CONVEX_SECRET`.
2. Create an **SMTP** credential: host `mailpit`, port `1025`, SSL/TLS off, no user or password.
3. Import the three files in `workflows/`, starting with `error-handler.json`. Pick the credentials in each node that shows a warning, then publish each workflow.

## How the workflows stay safe and send each email once

- **Signature first.** "Read signature" rebuilds the exact text Convex signed from the raw request body, since re-serialized JSON could differ. "Check signature" refuses a timestamp more than 5 minutes off and compares in constant time. A bad request gets 401.
- **Claim before sending.** "Claim event" asks Convex for the event. Only one claim wins, so a retry or a second delivery finds the claim and sends nothing. The webhook answers 200 once the claim is decided.
- **Retries.** HTTP and email nodes retry 3 times. If the email still fails, "Complete event" records `failed`, then "Fail the run" stops the run so the error workflow reports it.
- **One loan at a time.** In the reminders, each overdue loan is its own item. A loan whose claim fails is skipped, and it is due again tomorrow with a new key.
- **Minimal data.** n8n receives the recipient's name and email, the tool's name, and the dates. Error text sent back to Convex has email addresses removed. n8n deletes execution data after 7 days.

## Change the Convex URL

The **Config** node in each workflow holds the Convex URL (`http://host.docker.internal:3211`, the local backend seen from Docker), the app URL for links, and the sender address. Change them there.

## Export after editing

Keep workflow ids stable, so the error workflow link survives an import:

```bash
docker compose --env-file .env.docker exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n \
  n8n export:workflow --id=lendloopNotify01 --published --pretty --output=/tmp/request-notification.json
```

Then copy the file out, keep only `id`, `name`, `nodes`, `connections`, `settings`, `tags`, and an empty `pinData`, and search it for each secret's value and for email addresses. Both searches must find nothing but the sender address.
