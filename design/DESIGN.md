---
name: Pica
description: Your job search organised. Fully Yours.
colors:
  sun: "#f6b829"
  sun-hover: "#eea915"
  on-sun: "#2b2006"
  sun-bg: "#fdf0c9"
  sun-fg: "#865a00"
  accent: "#3a4fc8"
  accent-hover: "#2d3fa6"
  accent-bg: "#e6e9fc"
  accent-border: "rgba(58, 79, 200, 0.4)"
  accent-fill: "#3a4fc8"
  on-accent-fill: "#ffffff"
  canvas: "#f1ecf7"
  surface: "#ffffff"
  surface-2: "#f7f4fc"
  sidebar: "#dfd6ef"
  border: "#ddd5ea"
  border-strong: "#c3b9da"
  text: "#4e4769"
  text-h: "#1d1838"
  hover-tint: "rgba(29, 24, 56, 0.07)"
  backdrop: "rgba(29, 24, 56, 0.38)"
  info-bg: "#e4e8fb"
  info-fg: "#3e4f9c"
  info-solid: "#8597e6"
  warn-bg: "#fde9d3"
  warn-fg: "#8f5216"
  warn-solid: "#ee9f4c"
  warn-border: "rgba(238, 159, 76, 0.5)"
  success-bg: "#dcf1e6"
  success-fg: "#22694a"
  success-solid: "#5cbf90"
  success-strong: "#2c8d61"
  danger-bg: "#fbe1e6"
  danger-fg: "#a2324a"
  danger-solid: "#ec8598"
  neutral-bg: "#eee9f3"
  neutral-fg: "#676183"
  neutral-solid: "#b8b1ca"
  lavender-bg: "#ece4fb"
  lavender-fg: "#5a45a0"
  peach-bg: "#fde4d5"
  peach-fg: "#984e2b"
  on-strong: "#ffffff"
  tip-bg: "#110f26"
  tip-fg: "#cfc8ea"
  tip-action: "#f8c64a"
  stage: "linear-gradient(180deg, #b3c2ff 0%, #d9e0ff 62%, #ffe6c7 80%, #ffd3a8 100%)"
  stage-warn: "linear-gradient(180deg, #ffd885 0%, #ffe9b8 62%, #ffd6a6 80%, #ffbf8a 100%)"
  stage-danger: "linear-gradient(180deg, #f6b3c2 0%, #ffdbe2 62%, #ffd3c2 80%, #ffb39e 100%)"
  sunset-canvas: "#24213f"
  sunset-surface: "#2e2a52"
  sunset-surface-2: "#37335f"
  sunset-sidebar: "#1c1836"
  sunset-border: "#423d6c"
  sunset-border-strong: "#5a5490"
  sunset-text: "#c7c1e3"
  sunset-text-h: "#f5f1ff"
  sunset-accent: "#97aaff"
  sunset-accent-fill: "#4669ec"
  sunset-sun: "#f8c64a"
  sunset-sun-hover: "#ffd56e"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, Plus Jakarta Sans Variable, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "'tnum'"
  headline:
    fontFamily: "Bricolage Grotesque Variable, Plus Jakarta Sans Variable, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 760
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Bricolage Grotesque Variable, Plus Jakarta Sans Variable, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 760
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  wordmark:
    fontFamily: "Bricolage Grotesque Variable, Plus Jakarta Sans Variable, system-ui, sans-serif"
    fontSize: "23px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  subtitle:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 680
    lineHeight: 1.35
  body:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 650
    lineHeight: 1.3
  label:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "13.5px"
    fontWeight: 600
  counter:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 750
    lineHeight: 1
    fontFeature: "'tnum'"
  mono:
    fontFamily: "ui-monospace, SF Mono, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.35
rounded:
  sm: "10px"
  md: "16px"
  lg: "24px"
  pill: "999px"
spacing:
  hairline-gap: "3px"
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "18px"
  xl: "26px"
  content-y: "36px"
  content-x: "40px"
components:
  button-primary:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on-sun}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "7px 14px"
  button-primary-hover:
    backgroundColor: "{colors.sun-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.neutral-bg}"
    textColor: "{colors.neutral-fg}"
  button-default:
    backgroundColor: "{colors.accent-bg}"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "7px 14px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text-h}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "7px 14px"
  button-secondary-hover:
    backgroundColor: "{colors.hover-tint}"
  button-small:
    rounded: "{rounded.pill}"
    padding: "4px 11px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    size: "36px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-h}"
    rounded: "{rounded.sm}"
    padding: "7px 11px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.text-h}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 14px"
  nav-item-active:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.accent}"
  nav-pill:
    backgroundColor: "{colors.accent-bg}"
    textColor: "{colors.accent}"
    typography: "{typography.counter}"
    rounded: "{rounded.pill}"
    height: "22px"
    padding: "0 8px"
  nav-pill-finds:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on-sun}"
    typography: "{typography.counter}"
    rounded: "{rounded.pill}"
    height: "22px"
    padding: "0 8px 0 3px"
  segmented-tab-active:
    backgroundColor: "{colors.accent-fill}"
    textColor: "{colors.on-accent-fill}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  finds-box:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-h}"
    rounded: "{rounded.lg}"
  finds-box-sun:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on-sun}"
    padding: "24px 24px 22px"
  stage-tile:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text-h}"
    padding: "14px 16px"
  profile-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "14px 12px"
  profile-avatar:
    backgroundColor: "{colors.accent-bg}"
    textColor: "{colors.accent}"
    rounded: "{rounded.pill}"
    size: "52px"
  brand-sun:
    backgroundColor: "{colors.sun}"
    rounded: "{rounded.pill}"
    size: "32px"
  floating-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    width: "380px"
---

# Design System: Pica

## Overview

**Creative North Star: "The Magpie at Golden Hour"**

Pica is a flat, saturated field of colour, lit like the sky at either end of the day. Sunrise (light) is a pale dawn lilac with indigo ink. Sunset (dark) is an ink-violet ground with plum surfaces and lavender text. Two lights cross that field. Sun yellow marks what to press and what is new. Iridescent feather blue, taken from the magpie's wing, marks where you are.

It is an operate-mode app shell, dense and calm. The world is carried by type, palette, density and one signature move, not by decoration. Headings and big numbers are set in heavy Bricolage Grotesque, so the page reads as confident and a little playful. Every control is a pill and every container is a generously curved rectangle. Depth comes only from tone steps: canvas, sidebar, surface and surface-2 sit at different lightnesses and do the work a shadow would do elsewhere. Hairlines appear only where tone alone cannot separate two things.

The magpie is the brand: a minimal, flat, black-white-and-blue bird with a pointed beak and a long tail. It appears as a head on a blue square in the browser favicon and on a full-bleed sun square in the home-screen icon, it peeks out of the sun-yellow new-jobs counter wherever something shiny has arrived, it stands at the dashboard's count of jobs to review, and it stands on a golden-hour sky stage as the animated worker-status character and in empty states. The full rules are in [`design/mascot-brand-guide.md`](design/mascot-brand-guide.md). There are no forest, landscape or scenery motifs in the app. The painted exception is the setup wizard's parallax panel. Outside it and the mascot's sky stage, the golden-hour idea lives entirely in the palette.

**Key Characteristics:**
- Flat by rule: every shadow token is `none`; depth is tone.
- Two lights: sun yellow for action and novelty, feather blue for location and focus.
- Heavy grotesque display type over a friendly humanist sans UI.
- Pills for actions, curved rectangles (10 / 16 / 24px) for containers.
- The magpie head beside anything new.
- Two themes, Sunrise and Sunset, with the same roles and different lightness.

## Colors

Three roles and no more. Feather blue marks selection and where you are; the dark ink violet carries the grounds; sun yellow highlights what to press and what is new. Everything else is a soft tinted status pair or a data tone, never chrome.

### Primary
- **Marigold Sun** (`sun`; Sunset `sunset-sun`): the one thing to press and the one thing that is new. Form submit buttons and `.primary` pills, the add-job button, the new-jobs counter in the sidebar, the dashboard's "jobs to review" area when there is something to review, the brand disc behind the magpie, the setup wizard's progress segments, and text selection. Text on it is always **Sun Ink** (`on-sun`), never white. Hover deepens to `sun-hover` in Sunrise and brightens in Sunset.
- **Pale Sun** (`sun-bg`) with **Amber Ink** (`sun-fg`): the tinted, non-pressable form of sun, for soft highlights that are not actions.

### Secondary
- **Feather Cobalt** (`accent`; Sunset `sunset-accent`, a light periwinkle): where you are and where you can go. Links, focus rings and outlines, caret and checkbox accent, the active settings tab text and its underline, the current-page outline of the profile card, and the text of default (non-primary) buttons.
- **Feather Fill** (`accent-fill` with `on-accent-fill`; Sunset `sunset-accent-fill`): solid fills for "you are here" inside the page: the active segmented-control tab and the worker job count. (The side menu marks the current page with the bookmark instead, in `canvas`.) In Sunset the fill (#4669ec) is darker than the text accent so white text on it stays legible.
- **Feather Mist** (`accent-bg`, `accent-border`): the resting tint of default buttons and plain counters, the profile avatar disc (with `accent` initials), and the hover border of controls.
- **Golden-Hour Sky** (`stage`): the disc the mascot stands on, for the worker character, empty states, dialogs and the setup wizard. It's a vertical sky gradient, blue down to the bird's feet with a warm horizon under them, and one of the system's only two gradients (the other is the profile card's photo glow). The weather follows the worker: `stage-warn` (an amber sky) while it waits and `stage-danger` (a rose dusk) on error, and when the bird is `hungry` (out of LLM credits). It's always light and identical in both themes, so the black bird reads on the ink-violet Sunset UI too.

### Neutral
- **Dawn Lilac** (`canvas`): the page ground and the top bar.
- **Lilac Haze** (`sidebar`): the side menu, one tone step from the canvas. In Sunset it is the darkest layer (`sunset-sidebar`).
- **Dawn Paper** (`surface`) and **Lilac Paper** (`surface-2`): cards, lists, dialogs, inputs, panels and their hover step.
- **Lilac Hairline** (`border`) and **Violet Hairline** (`border-strong`): dividers and card edges; the strong one is for inputs, secondary buttons and floating panels.
- **Dusk Indigo** (`text`) for body copy and **Night Indigo** (`text-h`) for headings, values and control labels.
- **Hover Tint** (`hover-tint`): a translucent ink wash for hover on transparent controls and for trays.
- **Backdrop** (`backdrop`): dialog and drawer scrim.
- **Ink Tooltip** (`tip-bg`, `tip-fg`, `tip-action`): popups that stay a dark ink panel in both themes, with a sun-coloured action.

### Status
Each status is a pair (tinted `-bg` with readable `-fg`) plus a `-solid` for dots, bars and chart nodes: info (periwinkle), warn (apricot, with `warn-border`), success (sage green, with `success-strong` for solid confirm buttons), danger (rose), neutral (lilac grey) and lavender. Data views (the work-history timeline, company tag pills, application stages) add three tones of their own (`--data-teal`, `--data-orchid`, `--data-coral`, each with `-bg`, `-fg`, `-solid`; `--on-data-solid` is the dark ink on a solid). They are distinct from the chrome but chosen to sit beside it. Any yellow is always the site's sun (`sun`, `sun-bg`, `sun-fg`), never a new yellow.
- **Application stages** (status pill, interview stepper, offer buttons): applied is feather (`accent-bg` / `accent`) and interview is sun (`sun-bg` / `sun-fg`, with solid `sun` for held rounds and the current-round ring). Offer is teal, accepted is solid teal and rejected is coral; declined and closed are neutral. Accept offer is a solid teal pill; Decline turns coral on hover. On the offer card the two fill the card's foot instead (see Offer Card).
- **Company tags**: favourite is sun, interested teal, ghosted orchid, avoid coral.
- **Timeline**: positions alternate teal and orchid, education is sun (hatched) and certificates coral. Gaps are neutral, the scroll pointer and selection ring are feather, and tooltips use the ink tooltip. The peach pair (`peach-bg`, `peach-fg`) is unused and kept only as a token. Use the pairs for badges and pills, the solids for marks.

### Mascot
The magpie is raster art in three fixed colours: magpie black `#16161a`, magpie white `#fffdf9` and magpie blue `#12338e`. It doesn't follow the theme and is never recoloured. It has no colour tokens, and theme contrast comes from the `stage` disc it stands on. The full bird is a Spine cutout rig played on a canvas (`frontend/src/mascot/rig`, built by `design/mascot/tools/build_rig.py`), and the head is a static image. Sizes, backgrounds and motion rules are in `design/mascot-brand-guide.md`.

### Named Rules
**The Two Lights Rule.** Sun yellow means "press this" or "this is new"; feather blue means "you are here". A colour never borrows the other's job: a current page is never yellow, a primary action is never blue.

**The One Sun Rule.** Each page header or toolbar carries at most one sun pill. Everything else is a feather-mist default pill or a transparent secondary pill.

**The Sun Ink Rule.** Text and icons on sun are `on-sun` dark ink, in both themes.

## Typography

**Display Font:** Bricolage Grotesque Variable (optical sizing on, with Plus Jakarta Sans Variable and system-ui fallback)
**Body Font:** Plus Jakarta Sans Variable (with system-ui, Segoe UI, Roboto fallback)
**Label/Mono Font:** ui-monospace, SF Mono, Consolas for code

**Character:** A heavy, slightly quirky grotesque with tight tracking for headings and numbers, over a round, friendly humanist sans for everything you read and click.

### Hierarchy
- **Display** (760, 40px, 1.0, -0.04em, tabular figures): the big numbers on the dashboard's stage tiles. The count of jobs to review is the one larger number, at 84px (64px from 1,000 up).
- **Headline** (760, 40px, 1.04, -0.035em; 30px below 900px): page `h1`, balanced wrap.
- **Title** (760, 21px, 1.2, -0.02em): section `h2`.
- **Wordmark** (800, 23px, -0.04em): the "Pica" wordmark beside the brand mark. The profile name uses the same face at 19px/760, with the surname at 450.
- **Subtitle** (Jakarta 680, 15px, 1.35): `h3` and row titles.
- **Body** (400, 15px, 1.5): default text; intro paragraphs cap at 64 to 76ch.
- **Control** (650, 14px, 1.3): buttons, inputs, nav items (nav at 550, active at 700).
- **Label** (600, 13.5px): segmented tabs, small meta.
- **Counter** (750, 12px, tabular): nav counters.

### Named Rules
**The Heavy Ink Rule.** Bricolage Grotesque is for headings, display numbers, the wordmark and the profile name only. UI text, labels and controls stay in Plus Jakarta Sans.

**The Lined-Up Numbers Rule.** Tables, times, counters and stat values use tabular figures.

## Layout

A two-column app shell: a sticky 260px side menu (collapsible to a 76px icon rail) and a content column. The content column has a sticky 68px top bar on the canvas, with breadcrumbs on the left and the worker magpie on the right, separated from the page by one hairline. Page content is centred at a max width of 1120px with 36px top, 40px side and 80px bottom padding. Page headers sit 26px above the work area.

The dashboard is split like the side menu, into **Work Nest** (only while a position is held) and **Job Search**. Both are cards on `surface`; only the wider gap between them tells them apart, with no label, line or tone. In Job Search the finds box leads, with the next interview in a narrower column beside it (1.85 to 1) only while something is scheduled; below 1100px it moves under it. Cards are 16px apart, the sections 30px.

Spacing is compact and rhythm-based (2, 4, 8, 14, 18, 26px), suited to an operate-mode tool rather than a marketing page.

Below 900px the side menu becomes an off-canvas drawer (max 288px or 86vw) over a backdrop scrim, the top bar gains a menu button, content padding drops to 22px 16px 56px, and `h1` drops to 30px. Below 600px buttons go full width.

## Elevation & Depth

The system is flat. `--shadow-sm`, `--shadow-md`, `--shadow-lg` and `--shadow` are all `none`, and no surface casts a shadow. Depth comes from tone steps: the sidebar, canvas, surface and surface-2 each sit at a distinct lightness, so a card reads as "on top" because it is lighter (Sunrise) or lighter-plum (Sunset) than what is behind it. Floating panels (the worker dropdown, popovers) get a `border-strong` hairline and the large radius instead of a shadow. Dialogs use a `border` hairline over a tinted `backdrop`.

`box-shadow` is used only for rings, never for elevation: the focus ring (`0 0 0 3px` feather at 30 to 40% alpha), the avatar ring on the current page, and inset hairlines.

### Named Rules
**The Flat-By-Rule Rule.** No drop shadows, ever. If two layers need separating, step the tone first; add a hairline only when tone alone cannot do it.

**The Ring-Not-Lift Rule.** `box-shadow` may draw a ring (focus, current state) but never an offset or blurred lift.

## Shapes

Two shape families. Actions are pills: buttons, nav items (the bookmark keeps its left pill end), counters, segmented controls, the theme switch and progress bars all use a full radius (999px). Containers are curved rectangles on three steps: small (10px) for inputs, selects and small inner boxes; medium (16px) for cards and lists; large (24px) for dialogs, floating panels, the profile card and dashboard cards. Avatars, the brand disc and the mascot stages are circles. The dashboard's stage tiles have a small 6px corner inside their band so the seams read as cuts in one shape.

## Components

### Buttons
Rounded, confident, and colour-coded by job.
- **Shape:** full pill (999px), 7px 14px padding, 14px/650 text; small variant 4px 11px at 13px.
- **Primary (sun pill):** sun background, sun-ink text, sun border. Applied by default to submit buttons that are not `.secondary`, and opted in with `.primary`. Hover goes to `sun-hover`. Disabled turns to a quiet neutral pill (`neutral-bg`, `neutral-fg`) instead of a faded yellow.
- **Default:** feather mist background with feather text; hover adds the `accent-border`.
- **Secondary:** transparent with a `border-strong` hairline and heading-ink text; hover adds `hover-tint`.
- **Icon button:** 36px transparent circle in body ink; hover adds `hover-tint`.
- **Hover / Focus:** 140ms colour transitions, a 0.97 press scale, and the feather focus ring.

### Chips
- **Style:** badges are 999px pills, 12.5px/600, on `neutral-bg`; status badges use the matching `-bg`/`-fg` pair.
- **Counters:** plain nav counts (Interviews, Offers) are 22px pills on feather mist with feather text. A counter that asks for the user (new jobs to review, an overdue Employment journal) is the sun pill with the magpie head peeking out; there are no bell or warning-coloured counters.

### Cards / Containers
- **Corner Style:** medium (16px) for cards and lists, large (24px) for widgets, the profile card and panels.
- **Background:** `surface`; a card that opens doesn't change on hover; only its chevron button does (see Clickable Cards and List Rows).
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** a 1px `border` hairline; list rows are divided by hairlines inside one card.
- **Internal Padding:** about 18 to 22px.

### Clickable Cards and List Rows
- **The chevron says it opens:** a list row with a right chevron at its far right, or a card with a chevron in its top right corner, opens when clicked anywhere on it. There are no "Details" or "Open" buttons on cards; the chevron replaces them. Items that don't open have no chevron.
- **Rows:** the chevron (18px, body ink) sits at the far right, centred vertically. Rows keep 44px of right padding for it.
- **Cards:** the chevron is the card's 36px icon button (transparent circle, body ink), the last thing in the header, after any status control.
- **Hover:** the chevron turns feather and moves 2px right. A row also takes a `hover-tint` wash over its own background, so an inbox match or the active role still shows through (career rows use their position's colour), and its title turns feather. A card keeps its background, border and title as they are; only its chevron button lights up in feather mist.
- **Regions that do their own thing:** inline controls (buttons, links, the status picker, company pills) never open the item. Areas with their own work, like a note being written, the journal composer or an offer's decision bar, don't open it and don't show the hover. Keyboard users open the item with its title link or chevron button. In code, this is `shell/clickable.css`, `shell/OpenChevron.tsx` and `shell/openOnClick.ts`.

### Lists by Day
Applications (by the day sent) and Jobs (by the day found) are split into days, newest first, each its own list under a quiet 13px line: "2 days ago", the date and, right, how many (left out while more of that day may load). The sections on top, "To apply" and "To decide", are one unbroken list. In code, this is `shell/DayGroup.tsx` and `shell/days.ts`.

### Inputs / Fields
- **Style:** `surface` fill, 1px `border-strong`, 10px radius, 7px 11px padding, 14px heading-ink text. Selects draw their chevron from two gradient triangles in the text colour.
- **Focus:** border turns feather and the feather focus ring appears; hover shows `accent-border`.
- **Error / Disabled:** errors in `danger-fg`; disabled at half opacity.

### Checkbox
For a yes or no inside a form or a settings card, with its label on the right and, where needed, a 13px hint under the label. Never the browser's own.
- **Style:** a 20px box with a 6px corner on `surface-2`, behind a `border-strong` hairline. Checked, it's solid feather (`accent-fill`, the check in `on-accent-fill`), as the active tab and the "Hide from CV" switch are; the check is drawn in as the box fills.
- **Hover / Focus / Disabled:** the hairline turns feather; the feather focus ring; the box at half opacity, with the label still readable.

In code, this is `shell/Checkbox.tsx`.

### Eye Switch
For hiding something from a part of the app: "Hide from CV" on a career entry, "Filter out jobs from this company" in the company popup. A 52 by 30px pill track with an eye on its knob and the label on its right, with no hint: the label says what goes away. On, the track fills with feather (`accent-fill`) and the eye closes. It saves by itself.

In code, this is `shell/EyeSwitch.tsx`.

### Date and Time
A round's date is text among text, not a field: a 14px calendar icon and the date ("Not scheduled" while there is none) with a `border-strong` underline, both feather on hover. A click opens a floating panel (`surface`, `border-strong` hairline, 24px radius), no larger than its contents, with a calendar and a clock beside it (under it on phones) and a foot that says what is picked. The selected day and time are solid feather (`accent-fill`), as they say "you are here"; nothing is selected until it is picked.
- **The clock** is set by a click or by dragging its hand, first the hour, then the minutes in steps of five. The hours from 8 to 19 are on the large ring, where a watch has them, the others inside it; where the locale has AM and PM there is one ring and a switch. The digits above it can be typed over, for any minute and by keyboard.
- A round's time is optional: a day alone shows without one, and **Clear time** goes back to that.
- Picking the minutes leaves the panel open. **Done**, Enter in the time or a click outside applies what is picked. **Cancel** and Escape leave the date as it was.
- **A day alone** (a career entry's start and end, in its header) has the calendar without the clock: picking a day applies it, and the foot keeps only Cancel and, for an end date, the way back to none ("Current position"). The month and the year are menus, as such a day may be years away. The date reads as in the text around it ("Mar 2021", "present"), underlined but without the icon. Days that would put the end before the start can't be picked.

In code, this is `shell/DateTimePicker.tsx`, with react-day-picker's calendar and `shell/TimeClock.tsx`. The text, the panel and its foot are `shell/Picker.tsx`, shared with the duration.

### Duration
A round's duration stands right of its date, as the same kind of text: a 14px clock icon and the duration ("Add duration" while there is none, as it is optional). The panel is the same too, but what is in it must not be taken for the date's: a moment is round, a length is straight. What is set is solid feather in both.
- **The ruler** runs to 4 hours, with a tick every 15 minutes and labels on the hours and halves. The interview is a block on it (`accent-fill`) as long as it lasts, with an `on-accent-fill` grip on its right edge. A click or a drag sets it, in steps of 15 minutes; so do the arrow keys.
- **The digits** above it, hours and minutes, can be typed over for any other duration, up to 24 hours. A block longer than the ruler fills it and has no grip.
- Letting go of the block leaves the panel open, to adjust it. **Done**, Enter or a click outside applies it. **Cancel** and Escape leave the duration as it was, **Clear** takes it away.

In code, this is `shell/DurationPicker.tsx`.

### Location
A career entry's city and country are one text ("Kraków, Poland", after the country's flag; "Add a location" after a pin while there is none), which opens the same kind of panel: the country on the left, over the list of countries, and the city on the right, typed freely.
- The best match is selected while typing a country (`accent-fill`); the arrow keys and a click pick another. Enter goes on to the city. Picking another country empties the city.
- Picking leaves the panel open. **Done**, Enter in the city or a click outside applies it. **Cancel** and Escape leave the location as it was, **Clear** takes it away.
- The list keeps its height, so nothing moves while typing.

In code, this is `places/PlacePicker.tsx`. The field and the list are styled in `shell/picker.css`, shared with the company picker.

### Saving Without a Button
Where a change saves by itself (on leaving a field), the **save slide** is the preferred way to say so: the title of what was edited slides 24px aside for the feather spinner, then a green check for a moment, and slides back. The room it slides into is always kept free, so nothing wraps anew or moves around it. The spinner shows for at least 450ms, the check for 1.6s. A failed save shows no check; the error stands by the field and the text stays. Don't add "Saving…" or "Saved" texts or toasts for it. Where there is an explicit save button, the button says it instead. "Save notes" in the company popup shows the spinner with "Saving…", then the check with "Saved" on `success-bg`, at the same times and without changing its size. A round's notes, date and duration, on the interview cards and the application page, and every field of a career entry use it. Where there is a generated version to go back to (the LLM's text in the CV tab, a career entry's description and skills from the work journal), a feather dot stands in that room for as long as the user's own is used: pressing it reverts. A field with nothing generated behind it gets no dot. Where a pencil turns an edit mode on, as on the prep board, for the text of a career entry, for the notes of the work journal and for the Gmail labels, the spinner and the check take the place of its icon instead, with the same timing, and the title stays put. In code, this is `shell/SaveSlide.tsx` with `shell/useSaveState.ts`, and its `SaveAnnouncement` for screen readers; the pencil is `shell/EditToggle.tsx`, its icon `shell/SaveMark.tsx`.

### Navigation
- **Side menu:** on `sidebar`. The brand mark and wordmark sit at the top, then the profile card, then 40px pill nav items (14px/550, heading ink, 13px gap to an icon). Entries are grouped into labelled sections, **Work Nest** (Employment, My Career) and **Job Search** (Jobs, Applications, Interviews, Offers). Each label is 13px/720 Bricolage in `text`, followed on the same line by a `border-strong` hairline; on the icon rail only the hairline shows. The current page is a **bookmark**: the entry takes the page's own `canvas` colour, stays pill-rounded on the left, runs flush to the menu's right edge into the page with a square top-right edge, and joins it with a single 16px concave corner below. Its label and icon turn feather (`accent`) and bold. The bookmark doesn't slide or animate between entries; it simply sits on the current page, Settings at the bottom included. Hover previews the same tab shape (flush right, square top-right, concave corner below) in `hover-tint`, with the label staying heading ink; the entry right above the bookmark leaves the join to it. Nav entries have no transitions, so the shape and fill switch instantly. In the mobile drawer there is no page beside the menu, so entries are pills again and the bookmark becomes an `accent-bg` pill. Bookmarked applications open under Applications and bookmarked interview rounds under Interviews, hung from a `border-strong` guide line: 44px two-line entries (the job title or the round at 13px/550, its company at 12px in `text`). There is no limit on bookmarks: each list shows its first five and folds the rest behind a quiet "Show 12 more" / "Show fewer" text button (12px/600 in `text`), remembered per list. The open application or round never folds. A chevron beside the counter shows or hides them and only exists while something is bookmarked; the open application or round carries the bookmark tab while it is listed, otherwise its page's entry does. They are bookmarked with the ribbon hanging from the top right of their card (`shell/BookmarkRibbon.tsx`): an outline, over which the filled ribbon slides down from behind the card's edge (`t-slow`, `ease-slide`) and back up (`t-med`). The outline fades out as the ribbon comes in, and fades back in with a short delay (160ms) as it leaves. A newly bookmarked entry slides into the menu from its right edge (`t-slow`, `ease-slide`) while the entries below move down to make room (`t-med`); removing the bookmark plays it backwards, out to the right and then the room closes. Entries already there on load, or shown with the chevron, don't animate. Settings is pinned to the bottom, with the three-way theme switch (a tinted pill tray whose active segment is `surface`) in the footer and, at the footer's right edge, a small icon-only pill on the same tint with two links that open in a new tab, a short vertical bar (`text` at 40%) between them: a heart (Buy Me a Coffee) and a bug (the GitHub bug report form). Pressing the heart pops a handful of rose hearts (`danger-solid`) out of it, then opens the tab after 700ms; with reduced motion it opens at once.
- **Rail:** labels fade out; counters shrink to 17px badges on the icon corner.
- **Top bar:** breadcrumbs in body ink with the page name in heading ink at 650. When the trail doesn't fit, only the open item's title is ellipsised (or the group, on pages without one); on desktop the trail takes at most half the bar. Incoming jobs ride along the bar's whole width, dimmed under the breadcrumb.
- **Settings tabs:** underlined text tabs; the current tab is feather with a 3px feather underline that slides; hover previews a `border-strong` underline.
- **Segmented control:** a `surface` pill tray with a hairline; the active tab is a feather-fill pill.

### Profile Card
A 24px-radius `surface` card in the sidebar that links to the dashboard. It holds a 52px feather-mist avatar (initials in the display face) and the name in Bricolage. When the user has a photo, the card's ground is a soft **photo glow**: radial glows in the photo's two or three dominant hues (never the photo itself), with lightness pinned per theme (light L 0.90–0.95, dark L 0.34–0.40 at 70% over `surface`) and chroma capped, so the text keeps at least 5:1. Sickly hues are nudged, a loud clashing second colour is dropped, and grey or confetti photos get the plain `surface` card (`frontend/src/shell/photoPalette.ts`). On the dashboard the card is the current page and becomes the same bookmark as a nav entry: `canvas` fill, flush right into the page with the same square top-right edge and concave corner below, and its left side keeps the 24px card radius so it still reads as its own block. The avatar gets a feather ring.

### Setup Wizard
A new account is set up in a full-screen wizard before the app opens, on the sign-in screen's two columns: the ink brand panel (`tip-bg`, with faint rings centred on the stage disc) on the left, the step on `canvas` on the right. Its four steps are Account (choosing the password), CV, Details and Career, and each has its own still magpie scene on the `stage` disc: holding a key, carrying a CV, beside a name badge, on a stack of papers. The scenes crossfade from step to step, with the step's heading and one line beneath them. Above the step's card, a row of four 6px pill segments fills in sun up to the current step, so the first segment is already filled when the wizard opens, and the step just reached fills from the left. The steps are top-aligned so the bar stays put while the cards change height. Skipping is a quiet text link; the step's one action is the sun pill, bottom right. Values read from the CV carry a small feather-mist "from your CV" pill beside the label.

### Dashboard (signature)
One thing leads, as on the prep board, and what is situational appears only when it has something to say.
- **Work Nest:** the journal of each position held, as a question ("What did you work on at Acme today?") with the last seven days and the way to the full journal on its line. Once the day is logged, only that line is left, saying so.
- **Finds box:** one box joining cause and effect, with no padding of its own. Left, the sun area: the count of jobs to review at 84px, its label with a chevron, and the magpie standing on the area's bottom edge, looking at the count. The whole area is one link to Jobs. With nothing waiting it turns to plain `surface` behind a hairline, says "All caught up", and has no bird: yellow always means something waits. Right, **Jobs coming in**: today's numbers over two weeks of bars, all new jobs in `data-teal-bg` with the relevant ones inside in `data-teal-solid`, today's label in heading ink.
- **Next interview:** the soonest round, its day first ("Tomorrow") at 30px, with its Prepare link. The panel is `surface-2`, and the interview yellow (`interview-bg`, sun hairline) once the round is today or tomorrow. Later rounds are rows below it. Nothing scheduled, no column: there is no empty state.
- **Your applications:** one segmented band of stage tiles on `surface-2`, 3px seams, 16px outer radius: To apply, Awaiting reply, Interviewing, Offer. Each is a 40px number over the stage's status pill, and a stage with nobody in it has its number in `neutral-solid`. They all count where applications are *now*, never mixed with all-time totals; those are in the one quiet line at the top right. Under it, always in view, the flow graph (Sankey) shows how every application went.

### The Magpie Signature
On a sun background, the magpie head means "something is here for you" and appears in these places only: the home-screen icon (the head rising from the bottom of a full-bleed sun square) and the sun nav counters for new jobs and an overdue Employment journal (a sun pill with the head peeking out at its right edge, looking at the count, hidden on the rail). On the dashboard the whole bird says it, as a still frame standing on the bottom edge of the sun "jobs to review" area: the one full bird without a stage disc. The full-bodied magpie is the worker-status character on the pale feather `stage` disc, which turns pale sun while it waits and rose when in error. It has one Spine animation per mood (idle, working, waiting, error), blinks on top of them, and, once a busy queue drains, throws itself a party where it stands: sun rays turn behind it, a party hat drops onto its head, it toots a party blowout as confetti falls, and it settles back into its idle pose (`celebrate`). On Saturdays and Sundays the dashboard's Work log starts collapsed to a `Weekend` row: the magpie on a beach day in a Hawaiian shirt, wobbling gently by a coconut drink (`weekend`), on an 84px stage disc; a click on the row opens the log as usual until the dashboard is next loaded. When something fails to load, the stunned `error` bird on a rose `stage-danger` disc takes its place (`ErrorState`): one bird per area, however many loads failed, with a "Try again" button under the messages (the bird itself isn't clickable). The full bird always stands on a stage disc, because the black bird disappears on Sunset's dark grounds.

**Empty states** (`mascot/EmptyState.tsx`) are the magpie's other home, always on the pale feather `stage` disc, never on sun. The magpie is always off on its `weekend` beach day there, in the Hawaiian shirt. The `page` variant puts the animated full-body `weekend` bird on an 84px disc beside the message, inside a `surface` block at the 24px radius; below 600px it stacks and centres. The `inline` variant puts a still `weekend` frame, cropped to the head and shirt, on a 28px disc before a 14px line, for empty widgets, charts, dialog sections and the end of the jobs feed. The `tip` variant is the same line with the tip mark (the head on the disc, with a flat sun bulb centred over it that rises above the disc's top edge), for empty lines whose copy explains something, such as when the section fills in. Use them only for genuinely empty collections, never for a missing field (such as "No parsed description") or as decoration.

**Pica speaks** (`mascot/MagpieSays.tsx`) is how AI-written advice appears: a still bust of the magpie (head, chest and shoulder) cropped by a borderless 40px `stage` disc, facing right toward a speech bubble (`accent-bg`, `accent-border` hairline, 16px radius, a small tail level with the beak). Everywhere else the bird faces left, so a right-facing bird always means it is talking. It says the offer recommendation, sums up an interview round and its gaps on the prep board, explains a job's score in the ink popup (no bubble of its own there) and adds one-line remarks (`compact`: a 28px disc, 10px radius) under text it wrote from the journal. Inside a `surface-2` or tinted box the bubble is plain `surface`. Only text addressed to the user goes in it, never CV copy or errors.

### The Sheet
A detail page works on one tinted box, the sheet (`shell/sheet.css`): the `--sheet` token, a `border` hairline and the 24px radius. Its header, over a `border-strong` hairline, says what the sheet is about and holds a segmented control, which becomes a strip of its own below 600px. What is worked on lies on the tint as `surface` cards; quick facts stay beside the sheet in a narrower column with 17px headings, without boxes. Neutral pills and notes standing right on the tint take the `surface` ground, as their own would vanish. Below 900px the sheet comes first. The interview prep board, the application page and a career entry use it. The career entry is laid out like the application page: its text alone on the sheet, its facts (location, work mode, skills) in the column on the left, all edited where they stand. The text is for reading until the pencil circle in the sheet's foot turns it into a field, as on a prep card (`shell/EditToggle.tsx`). The sheet's foot, under a `border-strong` hairline like its header's, has a "Hide from CV" switch on the left, whose eye closes when it is on, and the pencil on the right; while editing, Delete (a bin in the same circle) and Done stand in its place. The header holds only the role, its type (a pill left of the company; a menu where it can be changed; "Not on CV" stands before it and "Pending" after it, both as tall), its company and its period, whose start and end are each changed by a click; the role shows the saves of them all. The sheet's header has buttons to the accepted offer the entry came from and to its work journal. A role change is added from a floating sun pill that morphs into the compose window, like My Career's + button.

### Application Page
Laid out like the interview prep board, mirrored: the facts on the left, the sheet on the right.
- **Header:** the job, its score and its company. The top right stays empty; the status is not there.
- **Sheet header:** the tabs Timeline, CV and Job post on the left; on the right the status pill, over the timeline it changes and in view on every tab.
- **Timeline:** the round count on top, so it never moves as rounds are added: a `surface` pill with feather − and +. Below it the states, joined by a line: rounds, and a state being edited, are `surface` cards with Prepare in their top right; the others are plain lines between them. A planned round's notes save on leaving them, which its name shows with the save slide.
- **Left:** CV, Salary, Work mode and Skills, in a column of at most 220px. Work mode is a segmented control of icons only (the ones of the job-matching chip), each mode's name in its tooltip; a position in the career has the same one (`applications/WorkModeSwitch.tsx`).
- **At the offer stage** Pica's recommendation stands above the sheet, as the brief does on the prep board.

### Work Journal
A day is logged the same way wherever it is (`work-history/JournalComposer.tsx`): the question ("What did you work on today?"), the last seven days, up to three suggestions and a text box.
- **The week strip** (`work-history/WeekStrip.tsx`) is the journal's mark: a solid feather disc with a check is a logged day, a dashed one is open, a feather ring is the day being logged. An empty weekend fades back, as nobody expects a log. On the dashboard it only shows; in the journal its days are buttons, so a missed one is filled in by clicking it. The calendar of the journal page speaks the same language: disc for logged, ring for picked.
- **Once logged**, the box gives way to one line ("Today is logged", with **Add more**), the day's check pops in and the new note shows for a moment on feather mist. That is the whole reward: no confetti, no bird. Text already written is never hidden, whatever day is picked.
- **Rhythm** is counted in weeks ("3 days this week, 9 weeks in a row"), never in days: a weekend or a holiday breaks nothing. It is a quiet line, not a number to chase.
- Without suggestions, a few openings ("Finished…", "Decided…") start the sentence. They suit any profession.
- **The overview** is a card per position held, laid out like an interview card: the earlier days logged down the left as its steps (feather discs with a check, each a link to its note, cut off where the box beside them ends), and the day being logged in a box whose tinted header holds the question and the week strip. Once the day is logged, the box shows its notes. An overdue card keeps its sun ring and pill. On phones the box comes first.
- **The journal page** is laid out like the application page. Left, in view while scrolling: the calendar of days logged (a logged day leads to its notes, an open one to writing it) and the skills. On the sheet, two tabs. **Summary** comes first and is open by default: the role description built from the notes, then a card per month with a button to its notes. **Notes** is the composer over a diary: a `surface` card per week, a row per day with its number in Bricolage, today's in feather. The page opens on it when a link leads to a note, and while there are no notes to sum up. A note is for reading until its pencil circle turns it into a field and shows the bin beside it; a click outside saves it, with the spinner and the check in place of the pencil. An emptied note stays as it was, as only the bin removes one.

### Interview Prep Board
A round's prep sheet is a board to take in at a glance, never a page of text. The gist is always in view; what they'll ask starts open and turns into a quiz on demand.
- **Top:** Pica says what the round will centre on.
- **Left, what they'll ask:** one sheet (see The Sheet) whose header holds the interviewer, the heading and, right, a segmented control between the likeliest questions and those about the CV. The interviewer never leaves the header's edge: when room runs out the heading goes to two lines, and once the sheet itself is at most 510px wide, in a window of any size, the control becomes its strip. Below the header, on the same tint, each question is its own collapsible `surface` box, 10px apart, so they never run together as one text. All start open. Pressing the interviewer turns quiz mode on, where they work like flash cards: all close, each to only its question, and opening one closes the rest. Pressing again opens them all. On hover a box's ground stays as it is: the question turns feather and the chevron turns feather and nudges 2px the way the box will move, as on list rows. It opens, under a hairline, to the one point to land ("Lead with ...", bold), the sample answer and, at the bottom, small pills naming its sources, which are not quoted. A question that rests on none of them says "Typical for this kind of round" on a neutral pill. Never drop that label or the pills: they are how the user tells a grounded tip from a generic one.
- **Right:** what to watch out for: a compact Pica speaks with the tip mark (the lit bulb over the head) for its bird says in one sentence what is most likely to cost the user this round and how to counter it. It never lists or repeats the boxes under it; without such a sentence there is no bubble. Under it, the posting's requirements the record doesn't show, in the `warn` pair, each box only its title until it opens to the answer (no label above, no posting quote). Then a numbered list of questions to ask. Below 900px it stacks under the questions.
- **The interviewer** (`interviews/InterviewerAvatar.tsx`) is a faceless flat bust, facing the user straight on, with short hair, a plain-lapelled blazer and an open shirt, kept to a few simple shapes (no hair highlight, lapel notches or collar flaps), in the blue of buttons (`accent-fill`, the skin a tint of it, lighter than the hair and blazer in both themes) because pressing it toggles quiz mode, left of the questions' heading with no disc: it stands on the header's bottom edge, which crops it at the chest. On hover or keyboard focus a white card with a question mark peeks up from below, in front of its blazer; in quiz mode the card is up and it wears round glasses, its one joke, in its own blue and white: no other colour. It is a placeholder, not a second mascot: no face, no mood, no bubble, no other use.
- **The title opens and closes, the pencil edits:** a click on a question only ever opens or closes its card, and the texts are for reading and selecting. An open card has one 36px pencil circle at its bottom right, level with the source pills (`surface`, `border` hairline, feather icon, feather mist on hover: the circle a step's notes are added with on the application page); a closed card has none. It turns the question and the answer (its bold point to land and the sample are one text) into fields where they stand (`border-strong` hairline, 10px radius, the feather edge and ring on focus) and the card's edge to `accent-border`; the box is drawn around the text, so nothing moves. **Done**, a feather-mist pill as tall as the circle, takes the pencil's place: the card stays in edit mode until it is pressed or the card is closed. Each text saves when it is left, Escape cancels it, and an emptied answer goes back to the suggested one, as its placeholder says. While it saves, a feather spinner takes the place of the icon on Done, or on the pencil once it is back, then a green check for a moment; the title stays put. Closed, a question longer than three lines ends in an ellipsis; open, it shows whole. The first line is bold while more follows it. While a card is edited, a trash circle left of Done (body ink, coral on hover) deletes the question, whether Pica wrote it or the user, after asking; an emptied question gets its text back. A feather text button at the bottom of the list adds a question to the open tab, its card already in edit mode, where it stays until it has a question or is deleted (without asking while it is blank); it has no source pills.
- The questions to ask them don't collapse, so their numbered list counts as one card: one pencil under it, at the far right of the line with the button that adds a question, edits them all until Done. They are saved in the same way, but have no Delete: one that is emptied goes away, as its placeholder says.
- The rest of the sheet can't be edited. **Regenerate** makes the whole sheet anew and drops every edit and added question, so it asks first when there are any. It is a secondary button in the page header, right of the round, with no text beside it, and only shows once the user edited the sheet (also that of a held round), or the round's type or a record it was made from changed. From the click until the new sheet is there, a feather spinner with "Regenerating…" takes the button's place and the old sheet stays where it is, dimmed to 45% and out of reach, as an application's CV does. Nothing here is a sun pill. While a round's first sheet is being made, Pica says so above skeleton cards.

### Offer Card
The facts are `surface-2` tiles. Career growth has no tile: its label and score, then Pica's bubble, stand directly on the card.

The decision fills the foot of the card edge to edge: Decline on the left half (`surface-2`), Accept on the right (`data-teal-bg`), 52px tall. The whole card answers the half under the pointer or keyboard focus: toward Accept it rises 4px and its hairline turns teal, and for Decline it shrinks back to 98.8% and its hairline turns coral. Its ground stays `surface`. There is no shadow; the move and the edge carry it. With reduced motion only the hairline changes. The jobs swipe card uses the same bar and edge colours (`shell/decision.css`), labelled Pass and Apply, but keeps still, with the round undo button under the deck. A row in the jobs "To decide" list answers its ✓ / ✕ with a teal or coral hairline around the whole row and keeps still.

### Gmail Monitor
The feature explains itself with one picture instead of text: an unread job mail branches into three lanes, rejection (coral), interview steps (sun) and anything else (neutral), each with what happens to the application and to the mail. The Gmail labels are tags in their lanes, each with the pencil circle, which turns it into a field where it stands and then shows the save. The address is edited in the personal details, so its pencil is a pill with a chevron.
- **Until it is connected** the page is four numbered steps, then that picture; done steps turn into a check on `success-bg`. Nothing else shows.
- **Once connected** the state leads, with a light (a green one that sends out a ring while it watches, `warn-solid` when paused or failing) and the last and next check. The numbers are sliders, as in the CV settings, and the script's upkeep is folded away.
- **Recent mail** lists what changed something or needs a look. Mail left alone is one folded line.

In code, this is `gmail/`.

### Dialogs and Panels
Dialogs: `surface`, 24px radius, `border` hairline, `backdrop` scrim, opening with a 420ms scale-and-rise. The company popup works like a small detail page: its name and facts on `surface`, then notes and jobs as cards on the `--sheet` tint, and its eye switch in a foot that stays in view. Floating panels (worker dropdown): `surface`, 24px radius, `border-strong` hairline, 380px wide, opening from their anchor corner.

## Do's and Don'ts

### Do:
- **Do** use the sun pill (`sun` / `on-sun`) for the single primary action in a header or toolbar, and for new-item counters.
- **Do** use feather blue (`accent`) for links and focus, and `accent-fill` / `on-accent-fill` for solid current-page and active-tab fills.
- **Do** separate layers by tone step (canvas, sidebar, surface, surface-2) before reaching for a hairline.
- **Do** give floating panels a `border-strong` hairline and the 24px radius.
- **Do** set headings, display numbers and the wordmark in Bricolage Grotesque Variable at 760 to 800 with negative tracking; set all UI text in Plus Jakarta Sans.
- **Do** make actions pills and containers curved rectangles on the 10 / 16 / 24px steps.
- **Do** put the magpie head beside a counter only when it counts new finds.
- **Do** keep chrome to the three roles: feather for selection, ink violet for grounds, sun for highlight. The profile avatar is feather mist (`accent-bg` / `accent`) and the mascot stands on the feather `stage`.
- **Do** define every new colour as a token in `index.css`, in both Sunrise and Sunset.

### Don't:
- **Don't** add drop shadows or set the shadow tokens to anything but `none`.
- **Don't** use glossy or decorative gradients; flat colour only. There are exactly two exceptions: the mascot's sky stage and the profile card's photo glow. Don't add a third.
- **Don't** colour the current page or active tab yellow, or a primary action blue.
- **Don't** put white text on sun.
- **Don't** mark AI content with a sparkle icon; let the magpie say it (`MagpieSays`).
- **Don't** put more than one sun pill in a page header or toolbar.
- **Don't** use forest, tree, landscape or other scenery motifs, outside the setup wizard's parallax.
- **Don't** set body text, labels or controls in Bricolage Grotesque.
- **Don't** recolour or restyle the magpie per surface, put the full bird anywhere but a stage disc (the dashboard's finds box is the one exception), or animate it with CSS. Its motion lives in the Spine rig.
- **Don't** use peach (`peach-bg` / `peach-fg`) outside the work-history certificate tone, or add a fourth chrome colour for warmth.
