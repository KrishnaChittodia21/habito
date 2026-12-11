# Calculations

All in `src/lib/calc.ts` (formulas) and `src/lib/plan.ts` (putting them together). Every number shown is one of:
**measured** (you entered it), **estimate** (a formula's output) or **projected** (a future value from a rate).

| Quantity | Formula | Source |
|---|---|---|
| BMI | kg / m² | WHO. Shown only as context, never as body fat |
| BMR | 10·kg + 6.25·cm − 5·age + 5 (male) / −161 (female) | Mifflin-St Jeor, *Am J Clin Nutr* 1990 |
| TDEE | BMR × 1.2 / 1.375 / 1.55 / 1.725 / 1.9 | Standard activity factors |
| Calorie target | TDEE ± rate × 7700 / 7, rounded to 5 kcal | ~7,700 kcal per kg of body weight change |
| Protein | 1.6 g/kg (lose, recomp), 1.8 (gain), 1.4 (maintain), rounded to 5 g | ISSN position stand 2017 range (1.4–2.0 g/kg) |
| Fat | max(25 % of kcal, 0.6 g/kg) | |
| Carbs | remaining kcal / 4 | |
| Fibre | 14 g per 1,000 kcal | Dietary Guidelines for Americans; ICMR-NIN gives similar |
| Water | 35 ml/kg, rounded to 100 ml | Starting estimate; heat and training raise it |
| Body fat | US Navy tape method, metric (male: waist, neck, height; female adds hip) | Hodgdon & Beckett 1984 |
| Fat / lean mass | weight × BF%, weight − fat | |
| Waist-to-height | waist / height (healthy < 0.5) | Ashwell 2012 |
| Activity kcal | (MET − 1) × kg × hours | Compendium of Physical Activities. Net of resting burn, so it isn't counted twice with TDEE |
| Trend | least-squares slope of weigh-ins over the last 28 days, needs ≥ 2 points spanning ≥ 7 days | |
| Smoothed weight | trailing 7-day average | |
| ETA | remaining kg / rate; range = rate ± 25 % | Shown only as "projected" with a range |

## Safety limits (never overridden)

- Loss rate capped at **1 % of body weight per week**; lean gain capped at **0.5 %**.
- Calories never below **max(BMR, 1,500 kcal male / 1,200 kcal female)**. When the floor applies, the slower real rate is shown.
- Steps target never below **10,000**.
- Every cap that changes the plan is listed in plain words in the plan preview.

**Worked example** (used by the e2e test): male, 30 y, 175 cm, 88 kg, lightly active, lose 0.5 kg/week →
BMR 1,829 → TDEE 2,515 → −550 kcal → **1,965 kcal**, protein **140 g**.
