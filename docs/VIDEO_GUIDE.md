# Loom video guide

Target length: 6 to 8 minutes. Say clearly that this is a prototype with sample data. That is honest, and it is still strong because the pipeline is real.

## Before you record

- Run `npm run dev` and open http://localhost:3000 in one tab.
- Open the n8n workflow canvas in a second tab (import `n8n/whop-payments-to-tracker.json`).
- Open Supabase table editor in a third tab, with the schema already run.
- Open your best project, Shortlist, in a fourth tab.
- Have the terminal ready with the test payment curl command from the README.

## Part 1: Intro (30 seconds)

Say who you are, then: "I'll show you a prototype of how I would build the ROAS and cash tracker, and then the project I am proudest of."

## Part 2: The dashboard (2 minutes)

1. Show the top cards. Point at ROAS and Cash ROAS side by side.
2. Say: "ROAS looks at revenue booked. Cash ROAS looks at what actually arrived after refunds and fees. That gap is the reason I show both."
3. Point at the orange callout that says how much booked revenue never became cash.
4. Scroll to the campaign table. Point at the campaign marked "Losing money". Say: "This campaign looks fine on revenue, but after refunds it earns back less than it costs."
5. Mention the "Unattributed" row: sales that have no campaign tag. "This is why I would make sure the utm_campaign value reaches Whop checkout."

## Part 3: How the data flows (2 minutes)

1. Show the "How the data gets here" box at the bottom of the dashboard.
2. Open the n8n workflow. Say: "Whop sends a webhook, n8n keeps only payment and refund events and forwards them to my API."
3. In the terminal, run the test payment curl. Refresh the dashboard and show it in Latest payments.
4. Run the same curl again. Say: "Whop can send an event more than once, so I save by payment id and a repeat never creates a duplicate."
5. Show the Supabase tables: `payments` and `ad_spend`.
6. Be honest about the next step: "Ad spend comes in through an API endpoint today. With real accounts I would add a daily n8n job that pulls spend from Meta, Google and TikTok."

## Part 4: What I would watch out for (45 seconds)

- Attribution: matching a sale to the ad that caused it.
- Refunds and chargebacks arriving days later.
- Events arriving twice or out of order.
- Time zones and currencies.

## Part 5: My best project (2 minutes)

Show Shortlist: the live app, the n8n workflow, the Supabase table. Say what you built and that you used Claude as your AI coding assistant.

## Closing (20 seconds)

Say you are ready to start the paid two week trial at 20 hours a week.

## If he asks "Did you build this?"

Yes, as a prototype with sample data, built with Claude as my coding assistant. I can explain every part of it. Know these answers before you send the video:

- What is the difference between ROAS and cash ROAS?
- Why does the webhook route save by payment id?
- How does the route check that a webhook really came from Whop?
- What happens if a refund event arrives before the payment event?
