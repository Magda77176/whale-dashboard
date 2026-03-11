# 🐋 Whale Dashboard — Polymarket Whale Tracker

Real-time tracking dashboard for prediction market whales on Polymarket. Monitors wallet activity, trade patterns, and performance across BTC and Weather markets.

## What it does

- **Tracks 14+ whale wallets** across BTC prediction and Weather markets
- **Real-time alerts** via Telegram when whales make significant trades (>$100)
- **Pattern detection** — identifies time-of-day patterns, win rates, and correlation with market prices
- **Daily capture** — automated snapshots of positions and P&L
- **Dashboard** — Next.js frontend with live stats, whale profiles, and trade history

## Architecture

```
Polymarket API → whale-alert.js (cron 2min) → Telegram alerts
                                             → data/daily/*.json
                                             ↓
                capture-daily.js (cron 23h) → all-time-stats.json
                                             ↓
                Next.js Dashboard ← API routes ← JSON data files
```

## Stack

- **Frontend:** Next.js 14 (App Router)
- **Data:** Polymarket CLOB API + Gamma Markets API
- **Alerts:** Telegram Bot API
- **Scheduling:** Node.js cron (autonomous, zero AI tokens)
- **Hosting:** Vercel (dashboard) + VPS (scripts)

## Scripts

| Script | Schedule | Purpose |
|--------|----------|---------|
| `whale-alert.js` | Every 2 min | Detect new trades, send Telegram alerts |
| `capture-daily.js` | 23:00 UTC | Snapshot all positions + P&L |
| `capture-results.js` | On demand | Capture resolved market results |
| `enrich-times.js` | On demand | Add timestamps to historical trades |
| `find-weather-whales.js` | On demand | Discover new weather market whales |
| `update-alltime.js` | Weekly | Compute all-time stats |

## Key Findings

- **15-min trade pattern**: Some whales consistently trade at specific times with 100% win rates
- **Weather market edge**: Temperature bracket prediction whales show ~70% accuracy
- **Copy-trading viability**: Top 3 BTC whales show 65%+ win rate over 30 days

## Setup

```bash
npm install
# Set env vars
export TELEGRAM_BOT_TOKEN=xxx
export TELEGRAM_CHAT_ID=xxx
# Run dashboard
npm run dev
# Run alerts
node whale-alert.js
```

## Live

- Dashboard: Deployed on Vercel
- Alerts: Running 24/7 on VPS
