# pi-optchat — agent instructions

- **Stage:** implementation (reread this file after every context compaction).
- **Repo role:** Pi extension implementing OptChat persistent memory (TypeScript).
- **Build:** `npm install (if needed); npm run check`.
- **Test:** `npm test (unit; live test explicit via npm run test:live)`.
- **Conventions / rules:** `npm run check` is tsc --noEmit; offline tests run on Linux; never call live model/network in default tests.
- **Work tracking:** this repo's `.beads` board when present (`br` from repo root); standing rules live in `~/.hermes/skills/system/standing-standards/SKILL.md`. Keep project-specific conventions here; no beads workflow block.

## Verification before claiming done

1. Run the test command above (or the documented manual check when no suite exists) and record the command/output.
2. Check `git status --short` so only intended files changed; commit with the bead id when tracked.
