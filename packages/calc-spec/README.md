# Calculation specification

`golden-vectors.json` is the contract between `calc-ts` and `calc-dart` (ADR-004). Both test suites run every vector. To change a formula, change the vectors first, then both libraries, and raise `formulaVersion`.

`fifo` vectors fix stock costing. Units: grams, paise, square metres, basis points (10000 = 100%). Rounding is half away from zero, applied once to the result: money and counts to 0 places, others to 4.

**Open** rules needing the domain adviser: DOC on stocking day (currently 0, as the developer document writes it), survival correction from mortality, partner-share base. Expected values have **not** been checked by an adviser or accountant.

Not yet implemented: price interpolation between board points, harvest simulator, stocking-weight ADG fallback, and the `asOf` field of the result shape.
