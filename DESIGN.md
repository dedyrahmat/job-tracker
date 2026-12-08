---
name: Job Desk
description: A personal job-search desk posted like an airport departures system.
colors:
  signal-yellow: "#ffd200"
  sign-black: "#111111"
  concrete-ground: "#ececea"
  panel-white: "#ffffff"
  panel-tint: "#f4f4f1"
  hairline-rule: "#e3e3e0"
  muted-ink: "#555555"
  label-grey: "#666666"
  bar-text: "#bdbdbd"
  on-yellow-ink: "#2b2600"
  danger-red: "#b3261e"
  status-active: "#2a62d6"
  status-interviewing: "#6a4bd8"
  status-assessment: "#b87400"
  status-offer: "#0a8f5a"
  status-hired: "#0b6b45"
  status-rejected: "#c62828"
  status-hold: "#5a6472"
  status-quiet: "#767676"
typography:
  display:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "76px"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  numeral-score:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "56px"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  numeral-count:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "42px"
    fontWeight: 900
    lineHeight: 1
    fontFeature: "tnum"
  headline:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.1
  title-detail:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.1
  title:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Source Sans 3 Variable, Source Sans 3, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.08em"
rounded:
  none: "0px"
spacing:
  gutter: "28px"
  gutter-phone: "16px"
  section: "22px"
  bar-height: "56px"
components:
  button-primary:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.signal-yellow}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
    height: "34px"
  button-outline:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.sign-black}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
    height: "34px"
  button-outline-hover:
    backgroundColor: "{colors.panel-tint}"
  button-sign:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.signal-yellow}"
    rounded: "{rounded.none}"
    padding: "8px 20px 8px 8px"
    height: "56px"
  sign-band:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.sign-black}"
    padding: "22px 30px"
  header-bar:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.bar-text}"
    height: "{spacing.bar-height}"
  panel:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.none}"
    padding: "18px 22px"
  pictogram-square:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.panel-white}"
    size: "28px"
  input:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.sign-black}"
    rounded: "{rounded.none}"
    padding: "6px 9px"
    height: "36px"
  flag-review:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.sign-black}"
    padding: "1px 6px"
---

# Design System: Job Desk

## Overview

**Creative North Star: "Terminal Signage"**

Job Desk is an airport departures system for one traveller: a developer running their own job search. The next thing that needs them is posted like a gate sign in a full-width yellow band; everything else is a departures board of ruled rows, uppercase column labels and bold status words. The mode is Operate: dense, scannable, built to be acted on inline rather than admired.

The world is made of three materials: light concrete ground, sign black and signal yellow. Panels are white slabs with square corners and no shadow, separated by the ground rather than by lines or lift. Weight carries the hierarchy: monumental 900-weight tabular numerals for dates, scores and counts, 700 for names and titles, 400 for supporting text. Pictograms are drawn, never typed, in one square-capped stroke inside black squares, the way a terminal sign pairs a symbol with a word. Motion is fast and mechanical, 120 to 180ms, with no bounce; the one signature movement is the split-flap turn of a status word.

It rejects the kanban-SaaS default of soft rounded cards on a grey canvas: nothing here is rounded, floated or tinted for decoration.

**Key Characteristics:**
- Signal yellow marks only the next decision or action, and the "you are here" wayfinding underline.
- Square corners everywhere; borders are 2px sign black, rules are 1px hairlines.
- Monumental 900-weight tabular numerals for every date, score and count.
- Status is always a drawn shape plus a bold word, never colour alone.
- Board tables with uppercase 12px labels over a 2px ink rule.
- Authored square-cap SVG pictograms in black squares.

## Colors

A three-material sign palette (concrete, black, yellow) with a muted status set that only ever backs up a shape.

### Primary
- **Signal Yellow** (#ffd200): reserved for the next decision or action. It fills the gate band, colours the text of every primary and sign button, lights a board column's header while a card is dragged over it, highlights a deadline due within three days, fills the "Needs review" flag and the duplicate-entry notice that asks for a choice. Outside that role it appears only as wayfinding: the active nav underline, the logo square, the skip link and text selection.

### Neutral
- **Sign Black** (#111111): text, the header bar and phone tab bar, every 2px border and table rule, primary-button fill, pictogram squares, focus outlines.
- **Concrete Ground** (#ececea): the page itself; the gaps between white panels are the only separators at layout scale.
- **Panel White** (#ffffff): every content slab, input and outline button.
- **Panel Tint** (#f4f4f1): hover rows, outline-button hover, the selected count cell, inline code.
- **Hairline Rule** (#e3e3e0): 1px row dividers and cell separators inside panels.
- **Muted Ink** (#555555): sublines, hints, meta text, empty states.
- **Label Grey** (#666666): uppercase table headers and field labels.
- **Bar Text** (#bdbdbd): inactive nav links and sync status on the black bar.
- **On-Yellow Ink** (#2b2600): the band's subline, a warm black that sits on yellow.
- **Danger Red** (#b3261e): error text and failed log rows.

### Status (supporting only)
- **Active** (#2a62d6), **Interviewing** (#6a4bd8), **Assessment** (#b87400), **Offer** (#0a8f5a), **Hired** (#0b6b45), **Rejected** (#c62828), **On Hold** (#5a6472), **Quiet** (#767676, shared by Withdrawn, Ghosted and Closed). These colour the 12px status mark only; the status word stays in sign black.

### Named Rules
**The Next-Move Rule.** Yellow means "this needs you next". If an element is not the next decision, the next action, or the "you are here" marker, it is not yellow. Never use yellow as decoration, a section tint or a hover colour.

**The Shape-First Rule.** Status colour is never the signal on its own. Every status has a distinct drawn shape and a bold word; the colour only backs them up, and three quiet statuses deliberately share one grey.

## Typography

**Display Font:** Source Sans 3 Variable (self-hosted via the variable font package; falls back to Source Sans 3, then system-ui)
**Body Font:** the same family
**Label/Mono Font:** the same family for labels; inline code uses the system monospace stack

**Character:** one humanist sans pushed to both ends of its weight axis. The 900 numerals read like painted gate numbers; the 400 body stays quiet and legible at desk density.

### Hierarchy
- **Display** (900, 76px, 0.9, -0.02em, tabular): the gate number in the band. 56px on phone.
- **Score numeral** (900, 56px, 0.9, -0.02em, tabular): the discovery match score. 36px on phone.
- **Count numeral** (900, 42px, 1, tabular): count strips. 34px on phone. Board column counts use the same treatment at 20px.
- **Headline** (700, 34px, 1.1): the band's event title. 22px on phone.
- **Detail title** (700, 26px, 1.1): an application's name in the detail pane.
- **Title** (700, 18px, 1.2): sign titles beside pictogram squares; discovery titles run 19px.
- **Body** (400, 15px, 1.45): base text; table numerals and dates step to 700 at 17px (15px on phone). Reading copy is capped at 72ch.
- **Label** (700, 12px, 0.08em, uppercase): table column headers and field labels, in Label Grey. Board flags use 11px at 0.06em.

### Named Rules
**The Monument Rule.** Dates, scores and counts are numerals at weight 900 with tabular figures. Never set a figure that a person scans for in a lighter weight or proportional digits.

**The Two-Weight Ladder Rule.** Hierarchy comes from weight, not colour: 900 for numerals, 700 for names, titles and status words, 400 for everything that supports them.

## Layout

A single centred column (max 1480px) on the concrete ground with a 28px gutter (16px under 760px), under a sticky 56px black bar. Panels sit 22px apart.

- **Today:** the full-width yellow band, then two columns (fluid and a fixed 400px side panel). Under 1100px they stack and the side panel ("Needs you") comes first.
- **Applications:** a horizontally scrolling board of 264px columns with scroll-snap, or a board table. With a record open, a 460px sticky detail pane joins the grid; under 1100px the detail becomes a full-screen sheet below the bar.
- **Board tables on phone:** the header row is visually hidden and each row becomes a wrapped flex line. Line one is the lead cell (name, flexing from a zero basis so a long name wraps in place) and the end cell (status) pinned top-right; a forced break follows, then the remaining cells flow as a muted second line.
- **Count strips:** one non-wrapping row of equal cells that scrolls rather than wraps, so no count is ever orphaned. On phone the fixed six-count strips become an even 2 x 3 grid; the filtering strip on Applications stays one scrolling row with snap.
- **Tab groups:** a framed row that scrolls as a lane. On phone the frame's right edge rides on the last tab, so a cut-off tab reads as more lane.
- **Phone navigation:** the nav moves to a fixed 64px black tab bar at the bottom with pictograms over labels and a yellow top rule on the current tab; it respects the safe-area inset.
- **Touch:** on coarse pointers, buttons, inputs, segmented controls and tabs grow to 44px.

### Named Rules
**The Ground-Gap Rule.** Panels are separated by the concrete ground showing through, never by a border or shadow around the panel itself. Lines live inside panels, as table rules.

## Elevation & Depth

The system is flat. Panels, cards, the band and the board have no shadow; depth is conveyed by white slabs on concrete and by 2px black rules. Only two floating layers lift off the page, because they genuinely sit above it: the sync menu and the toast.

### Shadow Vocabulary
- **Floating menu** (`box-shadow: 0 14px 36px rgb(0 0 0 / 0.22)`): the sync menu, which also carries a 2px black border.
- **Toast** (`box-shadow: 0 10px 28px rgb(0 0 0 / 0.28)`): the black confirmation toast.
- **Selected cell bar** (`box-shadow: inset 0 5px 0 #111`): an inset 5px black bar marking the active filter cell in a count strip. This is a marker, not elevation.

### Named Rules
**The Flat Sign Rule.** Nothing on the page surface casts a shadow. A shadow means the layer floats above the page (menu, toast); in-flow content never gets one.

## Shapes

Every corner is square (0px): panels, buttons, inputs, selects, cards, flags, pictogram squares. Borders are 2px sign black for interactive frames (buttons, inputs, tab groups, segmented controls, detail and save-bar rules) and 1px hairline for dividers. Pictograms are SVG on a 24px grid with a 2.5px stroke, square caps and miter joins, sitting in black squares of 28px (section titles), 22px (small) or 76px (52px on phone, Connect's gate). Status marks are 12px SVG shapes: ring Active, filled circle Interviewing, diamond Assessment, square Offer, triangle Hired, cross Rejected, hollow diamond Withdrawn, pause bars On Hold, hollow square Ghosted, dash Closed. Even native affordances (select chevron, date-picker icon) are redrawn in the same square-cap stroke.

## Components

### Buttons
Solid or outlined slabs; never rounded, never ghosted grey.
- **Shape:** square (0px), 2px sign-black border, 34px minimum height, 700 weight at 14px.
- **Primary:** sign-black fill with signal-yellow text. Hover lifts the fill to a slightly lighter black (#2a2a2a).
- **Outline:** white fill, black text and 2px black border; hover tints to Panel Tint.
- **Quiet:** borderless underlined text link with a thicker underline on hover.
- **Sign button:** the band's call to action: a 56px black slab with yellow text, led by a 40px square framed in 2px yellow holding an arrow pictogram.
- **Focus:** a 3px sign-black outline offset 2px everywhere; yellow on the black bar.
- **Transitions:** background and colour at 120ms on the shared ease-out curve.

### Sign Band
The gate sign at the top of Today: a full-width yellow slab with the monumental date (and an uppercase day line beneath it), the event title and subline, and the sign button. When there is no next event it turns quiet: white with a 2px black border, muted text.

### Sign Titles
Section headings are an 18px bold title beside a 28px black pictogram square holding a white 16px glyph. An optional muted note sits at the right.

### Board Table
Departure-board rows. Uppercase 12px Label Grey headers over a 2px sign-black rule; rows divided by 1px hairlines, 11px vertical padding, Panel Tint on hover. Dates and numbers are 700 tabular figures. The status column shows the status mark and bold word. Phone row grammar is described in Layout.

### Status Mark
A 12px SVG shape, one per status, followed by the status word in bold sign black. When a card is dropped into a new board column the word turns over with a split-flap motion: a 170ms rotateX from -85deg on the shared ease, hinged at the top edge. Under reduced motion it is effectively instant.

### Board Columns and Cards
264px columns (82vw on phone with mandatory snap). The column header is a white strip with a 2px black underline and a 900 count at the right; while a card is dragged over a column, its header lights signal yellow and its body darkens a step. Cards are white with a transparent 2px border that turns black on hover; a dragged card drops to 40% opacity. Flags are uppercase 11px tags in a 1.5px black frame; "Needs review" is filled yellow.

### Count Strips
Cells under a 2px black top rule, separated by hairlines, each a 900 numeral over a status mark and word (or a muted label). In the filtering strip the selected cell is tinted with a 5px inset black bar along its top.

### Inputs / Fields
- **Style:** white fill, 2px black border, square, 36px minimum height. Labels above are the uppercase 12px label style.
- **Focus:** the global 3px black outline, offset 0 on fields; the search field shows it around its whole frame.
- **Select and date:** native chevron and calendar icons replaced with square-cap pictograms.

### Navigation
The black 56px bar: a yellow logo square with the wordmark, then nav links in Bar Text at 600 weight that brighten to white on hover; the current page is white with a 3px yellow underline. Counts beside links are bold white tabular figures. Sync status sits at the right. On phone the links move to the bottom tab bar described in Layout.

### Tabs and Segmented Controls
A 2px black frame holding borderless 700 buttons separated by hairlines; the selected tab inverts to black with white text. Tab counts are 900 tabular numerals.

### Discovery Row
A 96px score column (the 56px monumental score and a muted caption), then title, meta and reasoning, then actions. A deadline within three days is highlighted on a yellow chip.

## Do's and Don'ts

### Do:
- **Do** reserve Signal Yellow (#ffd200) for the next decision or action: the band, primary-button text, a drag-target column header, due deadlines, needs-review flags and decision notices.
- **Do** pair every status with its drawn 12px shape and a bold word.
- **Do** set dates, scores and counts at weight 900 with tabular figures (76 / 56 / 42px).
- **Do** draw pictograms as SVG on a 24px grid with a 2.5px square-cap stroke, inside black squares.
- **Do** keep board tables to uppercase 12px headers over a 2px black rule with 1px hairline rows, and keep the phone row grammar: lead and status on line one, then a forced break.
- **Do** let count strips and tab groups scroll as one row rather than wrap; on phone, fixed six-count strips become an even 2 x 3 grid.
- **Do** format every date and time in one fixed timezone, the offset the data is stored in, so labels never shift with the viewer's device.
- **Do** keep motion between 120 and 180ms on the shared ease-out curve (cubic-bezier(0.16, 1, 0.3, 1)), and respect reduced motion.

### Don't:
- **Don't** round any corner; every surface, control and tag is square.
- **Don't** put shadows on in-flow surfaces; only floating layers (menu, toast) may lift.
- **Don't** use yellow as decoration, a section tint, or a hover state.
- **Don't** show status by colour alone or invent a status without its own shape.
- **Don't** use type glyphs, emoji or icon fonts as pictograms.
- **Don't** add bounce, spring or decorative motion.
