---
name: LiftFlow
description: Track workouts, PRs, notes and training history.
colors:
  bg: "#0a0b0d"
  surface: "#131518"
  surface-soft: "#0f1113"
  surface-raised: "#1a1d21"
  surface-deep: "#08090b"
  border: "#262a30"
  border-soft: "#1d2025"
  border-hover: "#353a42"
  text: "#f2f4f7"
  text-soft: "#c9ced6"
  muted: "#8b929c"
  muted-strong: "#5d636c"
  inverse: "#06121a"
  brand: "#3db8f5"
  brand-hover: "#5ec6f7"
  accent: "#f5c518"
  success: "#3ecf8e"
  warning: "#f5a524"
  danger: "#f26d6d"
  violet: "#a78bfa"
  blue: "#60a5fa"
  muscle-chest: "#fb7185"
  muscle-back: "#818cf8"
  muscle-legs: "#34d399"
  muscle-shoulders: "#fb923c"
  muscle-arms: "#e879f9"
  muscle-core: "#2dd4bf"
  muscle-neck: "#94a3b8"
  muscle-conditioning: "#a3e635"
typography:
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "14px"
  xl: "18px"
  pill: "999px"
spacing:
  card-pad: "16px"
  page-x: "24px"
  page-x-phone: "16px"
  page-max: "960px"
  tabbar-h: "64px"
components:
  button:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "9px 14px"
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.inverse}"
    rounded: "{rounded.md}"
    padding: "9px 14px"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-ghost:
    textColor: "{colors.muted}"
    rounded: "{rounded.md}"
  button-danger:
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.xl}"
    padding: "{spacing.card-pad}"
---

<!-- DRAFT from a code scan (src/styles/globals.css + src/lib/theme.js; pages use inline styles
     built from theme.js). Token values are extracted; the North Star, colour names and rules are
     proposed and need the owner's confirmation. Light theme values are in globals.css under
     :root[data-theme="light"]; this file documents the dark default. -->

# Design System: LiftFlow

## Overview

**Creative North Star: "The Training Log, Lit From the Logo"** (proposed — alternatives: "The
Coach's Clipboard", "Blue Hour Gym")

A calm, dark, utilitarian tracker: near-black graphite surfaces, hairline borders, one sky-blue
brand colour for action, and a soft ambient light from the logo's colours (blue at the top left,
violet at the top right) sitting at the top of every page. Colour carries meaning: blue is the
brand and action, yellow is a PR, green is recovery, and each muscle group has its own hue
wherever a lift appears.

The ambient glow is deliberate (taken from the logo, pinned in px so it sits the same on every
page) and very low (10% / 7%); it is atmosphere, not a neon effect.

**Key Characteristics:**
- Dark default with a matching light theme (same roles, darkened where colour carries text).
- Flat cards on graphite with hairline borders; depth from tone, not shadow.
- Sky-blue brand for action; PR yellow; recovery green; one hue per muscle group.
- Geist throughout.

## Colors

Cool graphite neutrals, a sky-blue brand, and a meaning-coded secondary set.

### Primary
- **Logo Sky Blue** (#3db8f5, hover #5ec6f7): primary buttons, focus outline and input focus
  ring, selected chips (14% tint), the resume card (6% tint, 35% border), every day of the week.

### Secondary
- **PR Yellow** (#f5c518): personal records.
- **Recovery Green** (#3ecf8e): recovery days and success.

### Tertiary
- **Logo Violet** (#a78bfa): the second ambient light at the top right; occasional accent.

### Neutral
- **Background** (#0a0b0d), **Surface** (#131518, cards), **Soft** (#0f1113, inputs),
  **Raised** (#1a1d21, default buttons), **Deep** (#08090b).
- **Border** (#262a30), soft (#1d2025), hover (#353a42).
- **Text** (#f2f4f7), soft (#c9ced6, body), **Muted** (#8b929c, meta), strong muted (#5d636c,
  placeholders).
- Status: warning #f5a524, danger #f26d6d.

### Muscle colours
Chest #fb7185, back #818cf8, legs #34d399, shoulders #fb923c, arms #e879f9, core #2dd4bf, neck
#94a3b8, conditioning #a3e635. The Big 3 take their muscle's colour (bench = chest, squat = legs,
deadlift = back). Notes have their own feel scale (rough #ff6b2c → PR #e4ff2f).

### Named Rules
**The Colour Means Muscle Rule.** A muscle hue appears wherever that lift appears (dots, tags,
bars, the Big 3), so colour always means "what you trained". Muscle hues stay clear of brand blue
and PR yellow.

## Typography

**Font:** Geist (fallback ui-sans-serif, system-ui).

**Character:** one clean grotesk for everything; hierarchy from weight and size, uppercase tracked
eyebrows for section labels.

### Hierarchy
- **Page title** (700, 28px, 1.1, −0.02em).
- **Section title** (650, 17px, 1.25, −0.01em).
- **Body** (400, 14px, 1.5, Text Soft); base page text 15px.
- **Meta** (400, 13px, 1.4, Muted).
- **Eyebrow** (600, 11px, 0.08em, uppercase, Muted).
- **Tabular** numerals only for values that change in place (timers); Geist's tabular figures space
  unevenly in running text.

## Layout

Single column up to 960px, 24px side padding (16px on phones). From 900px Home splits into Today
on the left and this week + the Big 3 beside it. At 760px and below the top nav hides and a fixed
5-column bottom tab bar (64px + safe area, blurred, 92% background) takes over; More opens above
it. Small-phone fallbacks at 560px and 360px collapse grids to one column.

## Elevation & Depth

Mostly flat with tonal layering: Background → Surface → Raised. Cards have a hairline border and
no shadow. Shadows are reserved for overlays (dialogs and menus: `0 24px 60px` at the shadow
colour, black 50%). The tab bar uses a 16px backdrop blur.

### Named Rules
**The Flat Card Rule.** Cards are separated by tone and hairlines, not shadow.

## Shapes

Gentle rounding on a small scale: 8px (small), 10px (buttons, inputs), 14px (inner panels), 18px
(cards), and pills for chips. 1px borders everywhere.

## Components

### Buttons
- **Default:** Raised fill, 1px border, 10px radius, 600 14px, 9px × 14px. Hover lifts the border
  to #353a42; press scales to 0.98; 120ms ease.
- **Primary:** Sky Blue with dark ink text; hover #5ec6f7.
- **Ghost:** transparent, Muted text; hover fills Raised.
- **Danger:** transparent with a 35% red border; hover a 10% red fill.

### Chips
- Selected: brand at 14% fill, brand text, 40% brand border.

### Cards
- Surface fill, 1px Border, 18px radius, 16px padding, no shadow. Resume card: brand tint.

### Inputs
- Soft fill, 1px border, 10px radius, 500 15px (16px on phones). Focus: brand border and a 3px
  brand ring at 18%.

### Navigation
- Top nav on wide screens; fixed blurred bottom tab bar (Home, Workout, Program, Progress, More)
  on phones.

### Muscle bar (signature)
- The week's training split by muscle group, in the muscle hues.

## Do's and Don'ts

### Do:
- **Do** take colours from `lib/theme.js` (`colors`, `muscleColors`, `tint()`); never hard-code a
  hex in a page.
- **Do** use the muscle hue wherever a lift appears.
- **Do** keep cards flat with hairline borders.
- **Do** keep inputs at 16px on phones.

### Don't:
- **Don't** use brand blue or PR yellow for a muscle group.
- **Don't** push the ambient glow brighter than 10% / 7%, or set its position in % (it slides off
  long pages).
- **Don't** use tabular numerals in running text.
