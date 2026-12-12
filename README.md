# Amer Karim - Salt Hydrolysis

The hydrolysis of salts in the Thanawiya chemistry course as a working page: why a salt solution is
neutral, acidic or basic, the hydrolysis constant and the degree of hydrolysis, the pH that follows, and
what dilution does to all of it.

Every number on the page comes from `lib.js`, the same file the test suite runs, so the page and the
tests cannot drift apart.

## What it does

- **The type of the solution** from the salt in a table of six (sodium chloride, potassium nitrate,
  sodium acetate, sodium carbonate, ammonium chloride and ammonium acetate). A salt of a strong acid and
  a strong base does not hydrolyse, a salt of a weak acid is basic, a salt of a weak base is acidic, and
  a salt of two weak parents is decided by whichever constant is larger. Each answer comes with the
  reason in Arabic and the acid and base the salt came from. Sodium carbonate and ammonium acetate are classification-only examples.
- **The hydrolysis constant** `Kh = Kw / Ka` for the salt of a weak acid and `Kw / Kb` for the salt of a
  weak base, with `Kw` taken as `1e-14` unless another value is passed.
- **The approximate degree of hydrolysis** `h ≈ sqrt(Kh / c)`, the ion concentration `sqrt(Kh c)` and the pH that
  follows from it: `pH = 14 + log sqrt(Kh c)` on the basic side and `pH = -log sqrt(Kh c)` on the acidic
  side, at 25 °C. A salt of a strong acid and strong base is treated as neutral. For sodium acetate and
  ammonium chloride, the tool only reports numbers when the estimated hydrolysis fraction is at most 5%
  and the estimated ion concentration is at least ten times the pure-water concentration. These are
  guardrails for the approximation, not a full equilibrium or activity-coefficient model. The same
  checks apply at both concentrations for dilution.

Reference: [OpenStax Chemistry 2e, 14.4 Hydrolysis of Salts](https://openstax.org/books/chemistry-2e/pages/14-4-hydrolysis-of-salts).
- **Dilution**: the same salt at two concentrations, showing the degree of hydrolysis rising by the
  square root of the dilution factor while the pH moves toward 7 rather than away from it.
- Refusals: a salt outside the table, a concentration or a constant of zero, a missing constant, text
  that is not a number, and a "dilution" that does not lower the concentration all raise a clear Arabic
  message instead of a made-up answer.

## Run the tests

```bash
npm test
```

Node 18, 20 and 22 are tested in CI (`.github/workflows/ci.yml`), which also checks that the page still
loads `lib.js` and does not carry its own salt table or its own square roots.

## Files

- `lib.js` - the salt table, the classification, the hydrolysis constant, the solution and the dilution
  comparison, no DOM.
- `index.html` - the page, Arabic, right to left, calling `lib.js`.
- `test/hydrolysis.test.mjs` - the suite.

## Live

https://amerkarimhm.github.io/Amer-Karim-Salt-Hydrolysis/

## License

MIT, Amer Karim.
