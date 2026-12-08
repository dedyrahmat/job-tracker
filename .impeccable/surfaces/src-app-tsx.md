---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

Scope: the whole Job Desk app shell and its four screens (Today, Applications, Discoveries, Activity) plus Connect and the settings panel. Mode: Operate.

Audience: one person running their own job search, on a laptop at a desk and on a phone between other things. Job: see what needs them today, act on it, and keep statuses true. Proof: every automatic status change shows the email that caused it. Constraints: manual edits always win over email sync; status is never shown by colour alone; works fully at 375px.

## Direction contract

THESIS: Job Desk is an airport departures system for one traveller. It refuses the kanban-SaaS default of soft cards on a grey canvas; the next thing that needs you is posted like a gate sign, and everything else is a departures board.

OWN-WORLD: Light concrete ground (#ececea), sign black (#111) and signal yellow (#ffd200). Yellow is reserved for the next decision and the next action, never decoration. Black header bar with a yellow active underline. White panels with no radius and no shadow. Section titles carry a 28px black pictogram square with a white glyph. Tables use uppercase 12px headers over a 2px black rule. Status is a drawn shape plus a bold word, one shape per status: ring Active, filled circle Interviewing, diamond Assessment, square Offer, triangle Hired, cross Rejected, hollow diamond Withdrawn, pause bars On Hold, hollow square Ghosted, dash Closed. Pictograms are authored SVG in one square-capped stroke, never type glyphs. Buttons: solid black with yellow text, or outlined in 2px black. Monumental tabular numerals at weight 900, in Source Sans 3.

STORY: The visitor opens the app and in one look knows the next event, what changed since they last looked, and what is waiting for a decision. They act inline (attach, ignore, mark ghosted, still active, save, apply) and trust the board because each automatic change cites its email.

FIRST VIEWPORT: Black 56px bar: yellow J square, Job Desk, nav, sync status at right. Below it, a full-width yellow band: a monumental date at 76px, the event title at 34px with its subline, an arrow, and a black "Open application" button with yellow text. Under the band, two columns (1fr and 400px): the left panel holds After that, Changed since you last looked, and a counts strip; the right panel holds Needs you and New discoveries. On a phone the band stacks and Needs you comes first. Signature interaction: on the Applications board, dragging a card lights the target column's header yellow, and a drop flips the status word over with a short split-flap turn (instant under reduced motion). Motion grammar: fast and mechanical, 120 to 180ms, no bounce.

FORM: challenger chosen (catalog wayfinding-cartography-signage-terminal-yellow-wayfinding), seed:9cb76fd7583ea6c7

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
