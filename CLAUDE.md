# Realm Defense

A browser tower-defense game in plain HTML, Tailwind (CDN) and canvas JavaScript.

## How work runs here: planner + crew

Any task bigger than a one-line fix uses the **crew** skill (`.claude/skills/crew/SKILL.md`):

1. **planner** (Opus, extra-high effort) thinks: it reads the code and `memory/` and returns a plan of small, independent tasks, each with a check that proves it is done.
2. **worker** agents (Haiku) do one task each, in parallel where tasks don't touch the same file.
3. **verifier** agents (Haiku) check each task against its check. A task that fails goes back to a worker with the verifier's notes, at most 2 retries, then back to the planner.
4. The main session merges the results and updates `memory/`.

You pay the expensive model only to think; the cheap ones do the work.

## Models: who does what

- **Main session: Sonnet, with Opus as advisor** (`.claude/settings.json`: `model`, `advisorModel`). Sonnet writes code and runs the crew. Claude calls the Opus advisor when it needs to plan, gets stuck on a recurring error, or wants a review before finishing. The advisor is experimental: Claude Code shows "Advisor Tool (experimental) is on". Use `/advisor off` to turn it off for yourself, or `claude --model opus` for a session that needs Opus throughout.
- **Searching and reading: Haiku** (`.claude/agents/explore.md` overrides the built-in Explore agent).
- **Crew:** planner on Opus (extra-high effort); workers and verifiers on Haiku.

## UI/UX Pro Max plugin

`.claude/settings.json` enables the **UI/UX Pro Max** plugin ([nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), MIT). Claude Code installs it from GitHub the first time you open the repo. It adds 7 skills: `ui-ux-pro-max` (searchable styles, palettes, font pairings, UX and accessibility rules, stack guides including Three.js), `design`, `design-system`, `ui-styling`, `brand`, `banner-design` and `slides`. It adds no hooks or MCP servers.

- Use it as a reference when designing, building or reviewing UI: contrast, focus, reduced motion, layout, colour.
- **It's guidance, not a mandate.** Keep this project's existing look; don't restyle anything that wasn't asked for (see Surgical Changes below).
- The `design` skill's logo generator calls outside AI image services, and `ui-styling` can run `npx shadcn`. Use either only when asked.
- It follows the repo's latest release (not pinned). `claude plugin marketplace update ui-ux-pro-max-skill` refreshes it.

## Coding guidelines

From [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (MIT), based on Andrej Karpathy's notes on LLM coding mistakes. Copied word for word, at commit 2c60614. Where they and the project rules above disagree, the project rules win.

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## Shared brain

`memory/` is the one memory every agent reads before it starts:
- `memory/context.md`: what this project is, its stack, its conventions
- `memory/decisions.md`: decisions made and why (append, newest last)
- `memory/lessons.md`: mistakes and fixes worth not repeating

Planner and verifiers read all three. Workers get the relevant lines in their task brief.

## Context budget

Auto-compact triggers at 40% of the context window (`.claude/settings.json`), leaving the rest for big tasks.
