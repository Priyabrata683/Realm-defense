---
name: crew
description: Run a multi-step task with an Opus planner, Haiku workers and Haiku verifiers. Use for any change bigger than a one-line fix, or when the user says "crew", "god mode" or "planner".
---

# Crew: plan with Opus, build with Haiku, verify every task

1. **Plan.** Start the `planner` agent with the user's goal. Don't start editing before its plan comes back.
2. **Build.** For each task whose `after` is done, start a `worker` agent with that task's `files`, `do` and `check`, plus any lines of `memory/` it needs. Start independent tasks in parallel (one message, several Agent calls).
3. **Verify.** For each finished task, start a `verifier` agent with the task and the worker's report.
   - PASS: the task is done.
   - FAIL: start a worker again with the verifier's notes. After 2 failures, stop and send the task back to the `planner` with all the notes.
4. **Finish.** Run the project's own check once over the whole change (see `memory/context.md`). Tell the user what changed and what passed.
5. **Remember.** Append the planner's `MEMORY` lines to `memory/decisions.md`, and any lesson from a FAIL to `memory/lessons.md`.
6. **Improve this skill.** If a step here caused a retry or confusion, add one line to "Lessons" below saying what to do differently. Keep the list short; merge or delete lines that no longer help.

## Lessons

<!-- The crew appends here. One line each: "<when> → <do this instead>". -->
- Two workers running git commands at once race on .git/index.lock → put all git mv/add steps in one task; workers never stage or commit, the main session does.
- A check script the planner writes → save it outside the repo (scratchpad) and give every verifier its own port.
- Several tasks edit the same file → run them in sequence and commit after each PASS, so each verifier's diff holds only its own task.
