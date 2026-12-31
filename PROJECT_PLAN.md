# Dawn Marketing & Ops Hub — Project Plan

**Location:** `G:\Shared drives\INFOTECH\GOOGLE\AntiGravity Projects\Dawn marketing`  
**Phase 1 Focus:** Catering Growth (CRM, Email Sequences, Daily Action Queue, Blitzing Calendar, Revenue Goal Tracker)

---

## Architecture & Why It Works Better

Rather than scattered AI prompts or a fragile spreadsheet, this app is designed as a **single, unified browser dashboard**:

- **Zero-install & Google Shared Drive friendly:** Clean HTML/CSS/JS web app with no `node_modules` bloat. Opens directly in Chrome or Edge.
- **Scales cleanly to 1,000+ leads:** Uses `IndexedDB` (with instant JSON backup/restore and CSV import/export) instead of slow, brittle spreadsheets.
- **Google-connected, not Google-limited:** Works immediately standalone today (1-click **Open in Gmail**, 1-click **Add to Google Calendar**, CSV import from Google Sheets). Can later add an optional **Google Apps Script bridge** for live two-way Sheets sync, automated Gmail sending, and unsubscribe/reply tracking.
- **Expandable modular shell:** Navigation is built to add the remaining 5 modules cleanly over time without rewriting the app.

---

## Phase 1: Catering Growth Hub

1. **Dashboard & Goal Tracker**
   - Configurable annual catering revenue goal (e.g., `$1,000,000` for 2027)
   - YTD actuals, monthly pacing chart, pipeline forecast, and conversion funnel (`Lead → Contacted → Replied → Blitz → Active Customer`)
   - Today's action counts (emails due, follow-ups due, blitzes scheduled)

2. **Catering CRM (1,000+ Leads)**
   - Fast search & multi-filter by status, category (`Corporate`, `School`, `Healthcare`, `Church`, `Sports`, `Event Venue`, `Real Estate`), priority tier, and next touch date
   - Lead drawer with full contact info, estimated order value, tags, activity timeline, and quick notes
   - Smart **CSV Import** (with column mapping + duplicate detection) and **CSV Export**
   - Automatic **Do Not Contact / Unsubscribe** tracking

3. **Email Sequences & Daily Outreach Queue**
   - Editable multi-step sequences with day-delay rules (e.g., Day 0 Intro, Day 4 Value Add, Day 9 Catering Menu/Offer, Day 18 Soft Breakup)
   - Merge tags: `{{FirstName}}`, `{{Company}}`, `{{Category}}`, `{{SenderName}}`, `{{StoreName}}`, `{{CateringLink}}`, `{{Phone}}`
   - Starter library: *Cold Corporate Intro*, *Post-Blitz Follow-Up*, *Re-Engage Past Customer*, *School / Church Outreach*
   - Daily Queue actions: **Preview**, **Open in Gmail** (pre-filled), **Copy**, **Mark Sent** (auto-advances step & sets next due date), **Snooze**, **Skip**

4. **Blitzing Calendar & Field Log**
   - Weekly/monthly calendar view for drop-bys, tastings, and follow-up calls
   - 1-click **Add to Google Calendar** & `.ics` download
   - Quick Blitz Log (notes, samples dropped off, outcome) that can auto-enroll a lead into the *Post-Blitz Follow-Up* sequence

5. **Settings & Data Portability**
   - Store name, sender name/title/email/phone, catering link, annual revenue goal, daily outreach target
   - 1-click full JSON backup & restore + sample demo dataset toggle

---

## Future Modules (Roadmap)

- **Phase 2 — Events & Social Media:** Content calendar, caption drafts, campaign templates, event checklist
- **Phase 3 — Donation Requests:** Intake log, Operator approval workflow, monthly donation budget tracker
- **Phase 4 — Team Care:** Birthdays/anniversaries digest, quarterly pulse survey tracker, SWOT builder
- **Phase 5 — Guest Care:** CARES & CEM weekly report generator (printable PDF view + house responsibility trends)
- **Phase 6 — Printables & Ops Tools:** Custom checklists, flyers, sign templates, and store trackers
