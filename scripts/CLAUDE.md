# Scripts

Rules for writing and running the engine's scripts. Auto-loaded when working in `scripts/`; root CLAUDE.md → Scripts lists the cross-cutting ones and how to call them.

## Code style

Scripts are hard to misuse: build from small single-purpose functions with obvious names, then compose them. Keyword-only arguments when two or more share a type; units in names (`timeout_s`); type hints always; return the detail, not just the total; validate the whole input at the boundary (match all of it, never search it for valid pieces) and reject the rest with a clear error. If a caller could easily get it wrong (call once and multiply, swap arguments), change the API and add a test showing correct use. Don't wrap trivial code.

## Long-running processes

**Long-running processes go through `node scripts/run.ts`** (Node 24, `scripts/run.json`): `npm --prefix app run app` starts the DM pages at `http://localhost:5177/` or reuses the running server; `job transcribe|diarize|narrate -- <args>` runs that script unless it's already running (add `--detach` before `--` for a long run that must survive a Claude Code restart, then `wait <name>`); `list` shows what's running; `stop <name>` stops one. A PreToolUse hook (`.claude/settings.json`) blocks the direct forms (`npx vite`, `uv run scripts/transcribe.py` …) and names the `run.ts` form. When the session ends, a hook stops the servers it started (`npm --prefix app run app -- --keep` survives). A new server or long job goes in `run.json` with a fixed port and a guard pattern; test with `node --test scripts/run.test.ts`. `run.ts` is the hub starter's shared copy: change it there first.
