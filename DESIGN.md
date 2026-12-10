---
name: Job Desk
description: A dark, familiar dashboard for one person's job search.
colors:
  ground: "#0f1319"
  card: "#171d26"
  tint: "#1f2733"
  raised: "#242d3a"
  line: "#29323f"
  line-strong: "#3d4858"
  field: "#6a7686"
  ink: "#e8ecf2"
  muted: "#9ba7b7"
  accent: "#3366e6"
  accent-dark: "#2a59d1"
  accent-ink: "#93b4ff"
  accent-tint: "#1c2a47"
  danger: "#ff8f86"
  warn-tint: "#37290f"
  warn-ink: "#f2c56b"
  status-active: "#7fa8ff"
  status-interviewing: "#b7a3ff"
  status-assessment: "#efb45c"
  status-offer: "#55d3a0"
  status-hired: "#8fe08a"
  status-rejected: "#ff918a"
  status-hold: "#b6c0cd"
  status-quiet: "#a1abb9"
typography:
  metric: { fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif", fontSize: "34px", fontWeight: 700, lineHeight: 1.1, fontFeature: "tnum" }
  headline: { fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif", fontSize: "26px", fontWeight: 700, lineHeight: 1.25 }
  title: { fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif", fontSize: "17px", fontWeight: 700, lineHeight: 1.25 }
  body: { fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif", fontSize: "15px", fontWeight: 400, lineHeight: 1.45 }
  small: { fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif", fontSize: "14px", fontWeight: 400, lineHeight: 1.45 }
rounded:
  card: "12px"
  control: "8px"
  pill: "99px"
  tight: "4px"
spacing:
  gutter: "32px"
  gutter-phone: "16px"
  section: "20px"
  sidebar: "232px"
components:
  button-primary: { backgroundColor: "{colors.accent}", textColor: "#ffffff", rounded: "{rounded.control}", padding: "0 14px", height: "36px" }
  button-outline: { textColor: "{colors.ink}", rounded: "{rounded.control}", padding: "0 14px", height: "36px" }
  card: { backgroundColor: "{colors.card}", rounded: "{rounded.card}" }
---

# Design System: Job Desk

## Overview

A standard dashboard, played straight, because the person using it asked for something easy. They chose it over the earlier airport-sign look. Patterns people already know (sidebar, cards, list, dropdown) always beat an original one. Dark mode only: the person asked for it, so there is no light theme and no switch.

The source of truth is `src/index.css` (tokens) and `src/App.css` (components).

## Colors

- **Nearer is lighter.** Page `ground`, then `card`, then `tint` on hover, then `raised` for anything floating. Fields are the opposite: a dark well cut into the card, with a `field` outline that keeps 3:1.
- **Blue is for action and selection.** `accent` only behind white text, `accent-ink` for blue text. Primary buttons, the current page, links, the selected tab, the open row. Never decoration.
- **Status has its own colours.** A label is text in the status colour over a 15% wash of it on the card.
- **Status is never colour alone.** Each one also has a word and its own drawn shape: ring Active, dot Interviewing, diamond Assessment, square Offer, triangle Hired, cross Rejected, bars On Hold, hollow square Ghosted, hollow diamond Withdrawn, dash Closed.
- Text meets 4.5:1 against what it sits on.

## Typography

One family, Source Sans 3. Hierarchy is size and weight: 700 for headings and numbers, 600 for names, labels and buttons, 400 for the rest. Numbers use tabular figures. Sentence case everywhere; no capitals as a style, no small line above a heading.

## Layout

- Computer: fixed 232px sidebar, content up to 1320px wide. An open application sits beside the list in a 440px panel.
- Under 1180px the panel covers the content. Under 760px the sidebar becomes a top bar and a bottom bar, and an open application fills the screen.
- The application table drops columns by its own width (container queries), and becomes stacked rows under 520px.
- Filter tabs are one lane that scrolls sideways under a finger, and wrap for a mouse, which cannot swipe.
- A panel that covers the list takes it out of reach of the keyboard too; closing it returns focus to the row.

## Elevation

Cards have a 1px border and no shadow. Only floating things (menu, message, bulk bar) have one. Cards are never placed inside cards.

## Components

- **Row:** one item, one line of facts, its actions on the right. On a phone the actions go below.
- **Status label:** a dropdown wherever the status can be changed; the same shape as plain text where it cannot.
- **Needs you row:** one question, the app's best guess as the blue button.
- **Message:** bottom of the screen, with Undo for every change to an application. It waits while pointed at or focused.
- **Save bar:** appears only for typed text. Status, stage, dates and tags save at once.
- **Motion:** 150 to 200ms, for state only. None under reduced motion.

## Do's and Don'ts

- Do give every list a way out when it is empty: say why, and what to do.
- Do keep touch targets at 44px on touch screens (status labels are 36px inside a taller row).
- Don't add a second accent, gradients, glows, or pure black and white surfaces.
- Don't ask the person something the app can work out.
