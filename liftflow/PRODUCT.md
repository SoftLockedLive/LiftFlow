# Product

<!-- impeccable:product-schema 1 -->

<!-- DRAFT: written from the repo and project notes without an interview. Lines marked
     "(inferred — confirm)" are guesses; everything else is backed by the code or README. -->

## Platform

web

## Users

- **Primary:** a lifter tracking their training on a phone: logging workouts, following a weekly
  program, watching PRs and progress.
- The owner trains on it themself; the "Peytonium" programs are theirs. (inferred — confirm)
- Other lifters: setup points new users to support (liftflowsupport@proton.me), and people were
  moved over from the old Vercel site with "Move my data". (inferred — confirm who they are and
  how many)

## Product Purpose

LiftFlow is a flexible training system that generates and tracks personalised workout plans,
progressive overload and recovery-aware scheduling based on the lifter's goals and availability
(from the repo README). It tracks workouts, PRs, notes and training history, with a coach that
suggests the next weights per rep range.

## Positioning

A plan-and-coach tracker: it builds the week from your goals and days, then coaches each rep range
of a lift from its own past sessions. (LiftFlow is frozen; Ghostcard carries new work.)

## Operating Context

- Used on a phone at the gym and at home to review; installable PWA, portrait.
- Places: Home, Workout, Program, Progress, plus History, PRs, Notes, Profile and Settings (in
  More on phones).
- Plate calculator, rest alerts, workout drafts, weekly summaries, a muscle balance bar, the Big 3
  (bench, squat, deadlift).
- Units: lb or kg.

## Capabilities and Constraints

- Next.js Pages Router, static export, served from Atlas at liftflow.softlockedlive.com. No server
  features (API routes, getServerSideProps, next.config redirects, image optimisation).
- All data in browser localStorage under `liftflow_*` keys; no accounts or backend. Devices move
  data with Settings → Export Data / Import Data. Data does not move between domains by itself.
- `MoveNotice` on `*.vercel.app` moves people off the old site; onboarding is skipped there.
- Ghostcard (ghostcard.softlockedlive.com) grew out of LiftFlow and is a separate app; LiftFlow
  stays live and unchanged by it. LiftFlow exports can be restored into Ghostcard.
- **Status: frozen / legacy (confirmed by the owner 2026-11-24).** LiftFlow stays live for existing users but gets no new design work; Ghostcard is where new ideas go. Keep changes to fixes.
  (undecided — confirm; this changes how much design work it should get)

## Brand Commitments

- Name: LiftFlow, with its own logo (the page glow is taken from the logo's colours).
- Voice: plain and short. The user dislikes over-explained, repetitive UI text (from their Gospel
  Labs rules; confirm it applies here too).

## Evidence on Hand

- `test/fixtures` and the test suite (node:test) with made-up training data.
- No testimonials, user counts or press exist. Do not invent any.

## Product Principles

1. Your data is yours and stays on your device; moving it never happens without asking.
2. The plan adapts to the lifter (goals, available days, recovery), not the other way round.
3. Coaching comes from your own history, per lift and per rep range.

## Accessibility & Inclusion

- Honors `prefers-reduced-motion` for its animations; focus-visible outline on buttons and links.
- 16px inputs on phones so iOS doesn't zoom. Light and dark themes, chosen before first paint.
