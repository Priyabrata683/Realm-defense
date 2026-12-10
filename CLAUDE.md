# Realm Defense

A browser tower-defense game in plain HTML, Tailwind (CDN) and canvas JavaScript.

## How work runs here: planner + crew

A change across several files uses the **crew** skill (`.claude/skills/crew/SKILL.md`); the main session does small fixes itself.

1. **planner** (Opus, high effort) thinks: it reads the code and `memory/` and returns a plan of small, independent tasks, each with a check that proves it is done.
2. **worker** agents (Haiku) do one task each, in parallel where tasks don't touch the same file.
3. **verifier** agents (Haiku) check each task against its check. A task that fails goes back to a worker with the verifier's notes, at most 2 retries, then back to the planner.
4. The main session merges the results and updates `memory/`.

You pay the expensive model only to think; the cheap ones do the work.

## Models: who does what

- **Main session: Sonnet, with Opus as advisor** (`.claude/settings.json`: `model`, `advisorModel`). Sonnet writes code and runs the crew. Claude calls the Opus advisor when it needs to plan, gets stuck on a recurring error, or wants a review before finishing. The advisor is experimental: Claude Code shows "Advisor Tool (experimental) is on". Use `/advisor off` to turn it off for yourself, or `claude --model opus` for a session that needs Opus throughout.
- **Searching and reading: Haiku** (`.claude/agents/explore.md` overrides the built-in Explore agent).
- **Crew:** planner on Opus (high effort); workers and verifiers on Haiku.

## Tools

- **UI/UX Pro Max plugin**: off here to save tokens (canvas game). Turn on with `/plugin` when doing UI work. Details: the `guidelines` skill.

## Coding guidelines

Think before coding (state assumptions, ask when unsure). Simplicity first (no speculative code). Surgical changes (every changed line traces to the request; match existing style). Goal-driven (define a check, loop until it passes). Full text: the `guidelines` skill. Project rules win.

## Shared brain

`memory/` is the one memory every agent reads before it starts:
- `memory/context.md`: what this project is, its stack, its conventions
- `memory/decisions.md`: decisions made and why (append, newest last)
- `memory/lessons.md`: mistakes and fixes worth not repeating

Planner and verifiers read all three. Workers get the relevant lines in their task brief.

## Context budget

Auto-compact triggers at 40% of the context window (`.claude/settings.json`), leaving the rest for big tasks.

Lean habits: search before reading, and read big files in parts. `/clear` between unrelated tasks. `/advisor off` for simple work.
