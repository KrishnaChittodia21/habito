# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite, installable PWA, deployed to GitHub Pages through GitHub Actions. No backend: IndexedDB for records, localStorage for preferences, JSON backup/restore and CSV export. (Set by the owner's brief.)

## Users

One person, the owner, on their own phone. Indian, mixes vegetarian and non-vegetarian days by weekday, and is working towards a target weight and physique. No other profiles or accounts.

## Product Purpose

A personal health operating system. It takes body measurements, goals, diet rules, activity and workouts, and turns them into a daily plan (calories, macros, meals, workout, steps), then tracks what actually happened and re-projects the journey. Success: the owner opens it every day, logs in seconds and always knows "am I on track, and what do I do next?"

## Positioning

Built around one person's actual week: per-weekday veg/non-veg rules, realistic Indian meals with gram-level quantities, activities added at any time without double counting, and social events planned against a weekly calorie budget. Every number is either measured, calculated by a documented formula, or explicitly labelled as an estimate or projection.

## Operating Context

- At the gym, mid-set: quick glances, large tap targets, logging sets/reps/weight in poor light.
- At home in the evening: deliberate meal logging and swapping ingredients.
- Morning check-in: weigh-in, the day's plan and the steps target.
- Weekly review: trends, monthly measurements and the 3D body comparison.

## Capabilities and Constraints

- Onboarding over several steps: profile, goals, measurements, diet rules, workout availability.
- Calculation engine: BMI, Mifflin-St Jeor BMR, TDEE, macros, fibre, water, Navy body-fat estimate, waist-to-height ratio, lean/fat mass, trend and ETA.
- Daily steps target is never below 10,000 (owner requirement).
- Modules: nutrition and meal planner, workout planner and logger with exercise demos, cardio alternatives, flexible activity calendar, event/holiday compensation, 3D body avatar with monthly comparison, achievements, analytics.
- All data stays on the device; clearing browser data loses it unless a backup exists.

## Brand Commitments

- Name: Habito.
- Futuristic, premium health-tech: dark-first, with light, glow, depth, live motion and 3D, in the same family as the owner's other apps (system-design-learn "Blueprint Nebula", ai-learn "Neural Aurora"). Old-school, print-like or flat-paper looks were rejected (v1 round, 10 Dec 2026).
- Still not a neon-on-black "gym bro" app and not a cutesy pastel wellness app.
- No emoji as icons and no fake statistics. Gradients, glow and glass are allowed when they carry meaning (state, energy, focus), not as wallpaper.

## Evidence on Hand

None yet. No real logs, photos or food database exist. Design mockups use illustrative sample data and must be labelled as such. No claims of medical accuracy, guaranteed results or wearable sync.

## Product Principles

1. Know the next action: every screen answers "what do I do now?"
2. Honest numbers: measured, estimated and projected values always look different.
3. Your week, not a template: diet and training rules are per-day and editable.
4. Sustainable over extreme: never reward over-exercise or severe restriction.
5. Fast in the gym, thorough at home.

## Accessibility & Inclusion

Touch targets of at least 44px for gym use, WCAG AA contrast in both light and dark themes, reduced-motion support, and metric units first.
