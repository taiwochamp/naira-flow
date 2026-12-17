# NairaFlow — Multi-Payday Personal Finance & AI Advisor

A privacy-first, mobile-friendly personal finance web app (PWA) designed for people with **multiple or irregular paydays** in Naira (`₦`).

## Features
- **Dynamic Home Hero (`Left Today` / `Safe to Spend`):**
  - In **Survival Mode**, **Left Today** is the hero number (`(Safe Cash + Spent Today) ÷ Days − Spent Today`), with explicit overspend adjustments for remaining days so cash lasts until payday.
  - In **Standard Mode**, **Safe to Spend** is the hero number alongside Enjoyment Cap, Protected Work Transport, Estimated Payday, and Locked Savings.
- **6 Categories + Custom Subcategories:**
  - `Rent (Savings)` & `Loan & Buffer` (Locked), `Work Transport` (Non-Negotiable & protected in Survival Mode), `Food, Bills & Survival`, `Internet & Data` (home unlimited + away mobile data together), and `Lifestyle & Family`.
  - Create custom categories and add/remove subcategories anytime—all synced automatically.
- **Quick Logging & Activity Analytics:**
  - **Log** tab features a fast **Spend | Money In** toggle with optional receipt/alert OCR scanning.
  - **Activity** tab provides a **Month-over-Month Summary**, separate Credits & Debits with search, date range, category filter, sorting, spending breakdown bars, and 1-tap Undo (`✕`).
- **Comprehensive Categorized Settings (`⚙️ Settings`):**
  - Organized into **Pace & Goals**, **Rules & Splits** (Large Credit Trigger, Category Split %, Flexible Income Sources), **AI & Alerts**, and **Cloud & Data**.
- **Optional Gmail Bank Alert Sync ([`gmail-monitor.gs`](gmail-monitor.gs)):**
  - Tracks individual email message IDs on a 5-minute trigger (staying well within Google's daily Gmail quota), strips CSS/HTML noise, ignores `Available Balance` figures, and detects internal self-transfer pairs for 1-tap confirmation.
  - Supports privacy-safe push notifications via `ntfy.sh` and requires `SYNC_KEY` (`?key=...`).
- **Optional Gemini AI Advisor:** Bring your own Gemini API key (`gemini-3.5-flash-lite`) for text, voice (`🎙️`), receipt image (`📷`) analysis, and full settings control—all AI-suggested changes require explicit `✓ Confirm` approval.
- **Zero-Loss Stability Architecture:** Global error boundary + error log, state invariant guards, 5 rolling local recovery snapshots, `IndexedDB` mirror, `visibilitychange`/`pagehide` backup flush, and optional **Private Secret GitHub Gist** auto-backup.

## Quick Setup
1. Open the live app on GitHub Pages (or serve `index.html` locally).
2. *(Optional)* **Gmail Sync:** Paste `gmail-monitor.gs` into [script.google.com](https://script.google.com), set a strong `SYNC_KEY` and your `NTFY_TOPIC`, run `setup()`, and deploy as a Web App (`?key=YOUR_SYNC_KEY`).
3. *(Optional)* **Gemini AI & Cloud Sync:** Configure your Gemini API key, `ntfy` topic, and Secret Gist backup inside **⚙️ Settings**.
