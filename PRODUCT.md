# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React (user's choice), built with Vite and TypeScript, plain CSS with tokens. Static site on GitHub Pages under the `/job-tracker/` base path. Data lives in a Google Sheet; a Google Apps Script bound to that sheet is the only backend (JSON API plus a daily Gmail sync).

## Users

One person: a developer running their own job search. They use it on desktop and phone about equally: a daily check-in at a desk, and quick status updates on the go. All times are shown in one fixed time zone (UTC+7).

## Product Purpose

Job Desk keeps every job application in one place and updates itself from email. When a confirmation, interview invite, assessment, offer or rejection arrives, the application moves on its own; anything the rules are unsure about waits in a review queue instead of being guessed. Success: opening the app answers "what needs me today" in seconds, and the sheet stays the trustworthy record.

## Positioning

The tracker is fed by the user's own inbox and their own scheduled job search, not by manual data entry. Discoveries found by the scheduled search close their own loop: when the "thanks for applying" email arrives, the discovery is marked applied and becomes an application with its details.

## Operating Context

- Source of truth: a Google Sheet with tabs Applications, Discoveries, Activity, Emails, Settings. Column headers and status strings are fixed; other automations depend on them.
- A scheduled search (outside this app) adds Discoveries with a match score, reasons and gaps several times a week.
- Gmail sync runs once a day in the morning, plus a "Sync now" button.
- Statuses: Active, Interviewing, Assessment, Offer, Hired, Rejected, Withdrawn, On Hold, No Response / Ghosted, Position Closed; each has finer stages.

## Capabilities and Constraints

- Screens: Dashboard (key numbers, review queue, dates, recent changes; the full activity log behind it), Applications (one list with a detail panel), Discoveries, a small sync panel.
- Manual edits always win: a field edited by hand is never overwritten by email sync.
- Never invent a status: low-confidence emails go to review; the one exception is an Active application silent for 60 days, which is marked ghosted automatically, with Undo, and reopens when a reply arrives.
- Archive, never hard-delete.
- Access is a per-device API token; the site and its repository are public, so nothing personal may be committed.

## Brand Commitments

Name: **Job Desk**. The user chose a familiar dashboard: rounded cards, one blue accent, coloured status labels, dark mode only.

## Evidence on Hand

Real data exists only in the user's private sheet. The repository holds synthetic demo data (`core/fixtures.js`); screenshots and demos must use it. Do not fabricate company names that read as real employers.

## Product Principles

1. What needs action comes first; history is one click away.
2. The machine proposes, the person decides on anything uncertain.
3. Manual edits are sacred.
4. Every automatic change is traceable to the email or run that caused it.
5. Calm under volume: dozens of applications should scan as quickly as five.
