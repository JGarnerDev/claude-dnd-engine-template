# App

Rules for the React dev app (the DM pages at `http://localhost:5177/`). Auto-loaded when working in `app/`. Start it with `npm --prefix app run app` (see `scripts/CLAUDE.md` → Long-running processes).

## Code style

App code is hard to misuse: build from small single-purpose functions with obvious names, then compose them. Keyword-only arguments (an options object) when two or more share a type; units in names (`timeout_s`); types always; return the detail, not just the total; validate the whole input at the boundary (match all of it, never search it for valid pieces) and reject the rest with a clear error. If a caller could easily get it wrong (call once and multiply, swap arguments), change the API and add a test showing correct use. Don't wrap trivial code.
