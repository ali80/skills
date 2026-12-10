# skills

Skills for Claude Code. `plan-fable` and `fix-opus` split work between models so the expensive one does less: Fable decides what to do; Opus does the editing. `log-task` records a finished session as a task in AOps, and also works in Codex. `trim-instructions` cuts a repository's agent instruction files down to what an agent cannot work out for itself.

| Skill | Run it in | What it does |
| --- | --- | --- |
| [`plan-fable`](plan-fable/SKILL.md) | an Opus session | Borrows Fable to plan a task, then implements the plan in the main session. |
| [`fix-opus`](fix-opus/SKILL.md) | a Fable session | Hands work the session already understands to Opus subagents, one batch at a time. |
| [`log-task`](log-task/SKILL.md) | any session, at the end of a task | Records the session's work in AOps as a finished task, with who did it and how long it took. |
| [`trim-instructions`](trim-instructions/SKILL.md) | any session, in the repository to trim | Shrinks `AGENTS.md`/`CLAUDE.md` and the docs they point to, moves history to an archive, and turns mechanical rules into checks. |

`plan-fable` and `fix-opus` use medium effort for the subagent. All four run only when you type the command; Claude never starts them on its own.

## plan-fable

```
/plan-fable <task>
```

Use it when you are working on Opus and the task needs a better plan than Opus would make alone.

1. A Fable subagent reads the code and returns an approach, what it assumed, what to validate, and any questions for you. It is asked for direction, not line-by-line edits.
2. You see the plan and approve it. Add "no approval needed" to the command to skip the wait; it still stops for questions and for destructive steps.
3. The main session works out the edits, implements them and runs the validation.
4. It goes back to the planner only if the approach turns out to be wrong.

## fix-opus

```
/fix-opus <which issues to fix>
```

Use it when you are on Fable and the session already knows what needs doing, for example after a code review: `/fix-opus 3, 4, 5 and all the medium issues`.

1. The session groups the items into batches by the files they touch.
2. One Opus subagent at a time works in the same checkout, with no worktrees. Each one verifies its own work, commits only the files it changed, and reports back. Nothing is pushed unless you ask for it.
3. The session relays each report and does not re-check the work. The last batch runs the full test suite.

To keep your own order, say so: `/fix-opus do steps 1 to 6 in this order, one batch per step`.

## log-task

```
/log-task [corrections]
```

Use it at the end of a task done in Claude Code or Codex, when the work should also show up in AOps tasks.

1. `session-time.mjs` reads the session's own transcript and adds up the stretches of activity. Gaps longer than 10 minutes count as time away.
2. The session drafts a title, a short description, the owner, a related AOps record if there is one, and a tag for the tool used.
3. You see the draft and can correct anything, including the duration. Nothing is written before you agree.
4. It creates the task, records one work session per stretch of activity, and marks the task done. On an AOps without `tasks.logFocusSession`, setting the past times needs your approval there; the corrections arrive as one batch.
5. Run it again later in the same session and it adds the new time to the same task instead of creating another.

It needs Node.js and a connection to the AOps agent gateway: the `aops` MCP server, or `pnpm aops` in an AOps checkout. In Codex, ask for it by name ("use the log-task skill").

## trim-instructions

```
/trim-instructions [what to focus on or leave alone]
```

Use it when a repository's agent instructions have grown by accretion and you suspect they hold capable agents back.

1. `measure.mjs` reports which files load into every task and which are only opened on demand. Size matters in the first group only.
2. Every line of the always-loaded file is tested: would a capable agent get this wrong after reading the code, and would the mistake pass the checks? Lines that fail are deleted, moved to the doc for their area, or replaced by a check. Lines that tell the agent how to think or how hard to try ("double-check your work", "think step by step") go; kept lines lose their capitalised emphasis and, where the code or you can say, gain when they apply and why.
3. Rules of taste (styling, layout, how to work) and checks that enforce taste are put to you as one batch, with what each protects. Rules about security, money, deployment and data safety stay.
4. `archive-docs.mjs` moves release notes and delivered plans out of the live docs with `git mv` and repairs the links.
5. Area docs are fact-checked against the code on a cheaper model. Expect corrected facts more than smaller files.
6. `instructions-audit.mjs` is copied into the repository's docs lint so the instruction file has a size cap and its links stay valid. With `--no-emphasis` (if you agree to it), capitalised emphasis cannot creep back either.

Nothing is committed unless you ask. It needs Node.js and git.

## Install

Copy a skill's folder into your user skills directory, then start a new Claude Code session:

- macOS and Linux: `~/.claude/skills/`
- Windows: `%USERPROFILE%\.claude\skills\`

For Codex, copy `log-task` into `~/.codex/skills/` (`%USERPROFILE%.codexskills` on Windows) and start a new session.

`plan-fable` and `fix-opus` need access to the Fable and Opus models in Claude Code.
