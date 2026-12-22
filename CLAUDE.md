# Working in this repo

- Read `CONVENTIONS.md` first. It covers naming, styling, shared code and testing.
- **Offline by default.** Every new app and screen works with no connection. See "Design philosophy" in `CONVENTIONS.md` and `docs/network.md`.
- **Tests first.** Before adding or changing behavior, write examples (given, when, then), have the owner confirm the expected results, write the tests, then the code. Never derive expected results from what the code does. Details: "Testing" in `CONVENTIONS.md`.
- Run the tests with `node --test tests/*.test.mjs` before committing. All must pass.
- Keep rules in plain modules that Node can import (no DOM, no database), so they can be tested.
