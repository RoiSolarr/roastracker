# ROAS and Cash Tracker

A working prototype that answers one question for a company selling on Whop: for every dollar spent on ads, how much money actually reached the bank?

It shows two numbers side by side. ROAS uses revenue booked. Cash ROAS uses cash collected, which is revenue minus refunds and fees. The gap between them is where profit quietly disappears.

Built with Next.js 15, TypeScript, Supabase and n8n.

## Run it right now (no accounts needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no environment variables, the dashboard runs on built in sample data and shows a "Sample data" badge. The sample set has five campaigns, refunds, failed payments and one campaign that loses money, so there is something to talk about.

## Connect your own Supabase

1. In Supabase, open SQL Editor, paste the contents of `supabase/schema.sql` and run it.
2. Copy `.env.example` to `.env.local` and fill in:
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from Project Settings, API.
   - `APP_API_KEY`: any long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.
3. Restart `npm run dev`. The badge changes to "Live data from Supabase" and the dashboard is empty.
4. To fill it with demo data, run:

```bash
curl -X POST http://localhost:3000/api/seed -H "x-api-key: YOUR_APP_API_KEY"
```

   Sample rows are marked `source = 'sample'`. Remove them later with `delete from payments where source = 'sample';`

The service role key is only used on the server. It never reaches the browser.

## Send a test payment

```bash
curl -X POST http://localhost:3000/api/webhooks/whop \
  -H "x-api-key: YOUR_APP_API_KEY" \
  -H "content-type: application/json" \
  --data @docs/sample-whop-payment.json
```

Refresh the dashboard and the payment appears under "Latest payments". Sending the same event twice does not create a duplicate.

## Add ad spend

```bash
curl -X POST http://localhost:3000/api/ad-spend \
  -H "x-api-key: YOUR_APP_API_KEY" \
  -H "content-type: application/json" \
  -d '{"rows":[{"spend_date":"2026-12-15","platform":"meta","campaign":"meta_cold_webinar","spend":312.40}]}'
```

The campaign name must match the `utm_campaign` value that your checkout sends to Whop, otherwise sales and spend land in different rows.

## n8n workflows

Import both files from the `n8n` folder (n8n, Workflows, Import from file).

| File | What it does |
| --- | --- |
| `whop-payments-to-tracker.json` | Receives Whop webhooks, keeps payment and refund events, forwards them to `/api/webhooks/whop`. |
| `daily-roas-alert.json` | Every day at 8 AM, calls `/api/metrics?days=7` and posts to Slack if ROAS is below target. |

After importing, replace `https://YOUR-APP.vercel.app`, `PASTE_YOUR_APP_API_KEY_HERE` and the Slack webhook URL. For testing against your laptop, expose it with a tunnel or deploy first.

You can also point Whop straight at `/api/webhooks/whop` and skip n8n. In that case set `WHOP_WEBHOOK_SECRET`, and the route verifies Whop's signature itself.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import it in Vercel and add the same variables as `.env.local`.
3. Deploy.

For a public demo link, set `DATA_MODE=sample`. The deployed dashboard has no login, so do not show real company numbers on a public URL. Protect it first with Vercel password protection or Supabase Auth.

## How the numbers are calculated

| Number | Meaning |
| --- | --- |
| Revenue booked | Gross amount of every successful payment, even if refunded later |
| Cash collected | Revenue booked minus refunds minus fees |
| ROAS | Revenue booked divided by ad spend |
| Cash ROAS | Cash collected divided by ad spend |
| Net after ads | Cash collected minus ad spend |
| Cost per order | Ad spend divided by paid orders |

Failed, pending and canceled payments are not counted as revenue. Failed payments are shown separately. Days follow UTC.

## Project layout

```
app/page.tsx                 the dashboard
app/components/              KPI cards, chart, tables
app/api/webhooks/whop/       receives Whop events
app/api/ad-spend/            saves daily ad spend
app/api/metrics/             numbers and alert text for n8n
app/api/seed/                loads demo data into Supabase
lib/metrics.ts               all the ROAS and cash math
lib/whop.ts                  signature check and event cleaning
lib/sample.ts                sample data generator
supabase/schema.sql          tables
n8n/                         two importable workflows
docs/VIDEO_GUIDE.md          what to show in the Loom video
```

## Known limits

- Tested here: the dashboard, the math, API key checks, signature verification and event cleaning. Not tested here: a real Supabase project, a real Whop account and a real n8n instance, since none were available. Run the test payment above to confirm your own setup.
- The Whop payload mapping follows Whop's published webhook documentation. Check a real test event from your Whop dashboard, especially the refund events, because Whop documents refunds separately from payments.
- Attribution depends on the `utm_campaign` value reaching Whop in the payment metadata. Without it, sales show as Unattributed.
- Ad spend is added through the API. Pulling it automatically from Meta, Google or TikTok is the next step, shown as a dashed box on the dashboard.
- Amounts are treated as USD. Other currencies use Whop's `usd_total` when it is present.
