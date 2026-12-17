# NairaFlow — Multi-Payday Personal Finance & AI Advisor

A privacy-first, mobile-friendly personal finance web app (PWA) designed for people with **multiple, irregular paydays** in Naira (`₦`).

## Features
- **Safe to Spend vs. Locked Savings:** Separates daily spending cash (`Bills & Survival`, `Data`, `Family`, `Enjoyment`) from locked goals (`Rent`, `Emergency Buffer`, `Loan Repayment`).
- **Survival Mode & Daily Limit:** Calculates today's allowance from your start-of-day cash (`(Safe Cash + Spent Today) ÷ Days`) and future-day pace separately, with a conservative payday date picker (`Est.`).
- **Auto-Split Paydays:** Divides incoming salaries across 7 customizable buckets in 1 tap.
- **Debits & Credits Analytics:** Filter by text, bucket, or date range; sort by newest, oldest, highest/lowest amount, or bucket; and view live spending breakdown bars.
- **Optional Gmail Bank Alert Sync ([`gmail-monitor.gs`](gmail-monitor.gs)):**
  - Tracks individual email message IDs (never misses threaded alerts) and ignores `Available Balance` figures when extracting transaction amounts.
  - Detects likely internal self-transfer pairs for 1-tap confirmation.
  - Supports privacy-safe push notifications via `ntfy.sh` (sends generic `"New bank alert"` text without amounts).
  - **Security:** `doGet(e)` refuses to return alerts until `SYNC_KEY` is configured in the script and passed via `?key=...`.
- **Optional Gemini AI Advisor:** Bring your own Gemini API key (`gemini-3.5-flash-lite`) for text, voice (`🎙️`), and receipt/alert image (`📷`) analysis. All AI-suggested changes require explicit `✓ Confirm` approval.
- **Local-First + Safe Backups:** Saves locally (`localStorage` + `IndexedDB` mirror) with optional **Private Secret GitHub Gist** auto-backup. Restoring previews the backup date/totals first and keeps a 1-tap **Undo Last Restore** snapshot.

## Quick Setup
1. Open the live app on GitHub Pages (or serve `index.html` locally).
2. *(Optional)* **Gmail Sync:** Paste `gmail-monitor.gs` into [script.google.com](https://script.google.com), set a strong `SYNC_KEY` and your own `NTFY_TOPIC`, run `setup()`, and deploy as a Web App (`?key=YOUR_SYNC_KEY`).
3. *(Optional)* **Gemini AI:** Paste your free API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) inside **⚙️ Gemini Key**.
4. *(Optional)* **Cloud Sync:** Generate a GitHub token with only the `gist` scope and paste it into **☁️ Cloud Sync** for automatic encrypted-at-rest Secret Gist backups.
