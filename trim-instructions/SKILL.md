---
name: trim-instructions
description: Shrink a repository's agent instruction files (AGENTS.md, CLAUDE.md and the docs they point to) so capable agents are not weighed down by rules the code, a check, or their own judgment already covers. Use only when the user runs trim-instructions or asks to trim, prune, slim down or clean up agent instructions, rules or agent docs in a repository.
argument-hint: "[what to focus on or leave alone]"
disable-model-invocation: true
---

# Trim a repository's agent instructions

<request>
$ARGUMENTS
</request>

Instruction files grow by accretion: every past mistake leaves a rule behind, and nobody removes one. The file that loads into every task ends up full of lines that restate the code, repeat what a lint already enforces, or prescribe taste. A capable agent pays for all of it on every task, and the absolute wording ("only", "never") gets applied to situations it was never written for.

The goal is not a small file for its own sake. It is that every line an agent is forced to read is one it could not have worked out and would have got wrong.

## Two tests

Apply these to every line. They decide what stays; the next section decides how a kept line reads. The steps after that are just the order to apply them in.

**Test 1, is it needed?** Would a capable agent get this wrong after reading the code, and would the mistake pass the checks?

- The code shows it (stack, folder layout, where the router lives): delete it.
- A check already rejects the mistake: delete it; the check's message does the teaching.
- A check could reject it: add the check, then delete it (step 5).
- It matters only in one area: move it to that area's doc, keeping its meaning.
- It is default agent behaviour (do not commit secrets, do not revert unrelated changes): delete it.
- It tells the agent how to think or how hard to try, not what is true: "double-check your work", "think step by step", "write out your reasoning first", "be extra careful", "always hand X to a subagent", "have a reviewer check every step". Current Claude models do these unprompted, so the line usually adds cost on every task and catches nothing. Delete it and list it in the report, unless it is really one of these, which stay: a named check on finished work ("`npm test` passes before you report done"), a point where the owner wants to approve something ("show the plan and wait"), or a note on when a subagent is worth using. If you cannot tell which it is, hold it for step 3.
- It prescribes steps for ordinary work ("when adding a feature: 1… 2… 3…"): replace it with the goal and what done looks like. Keep the steps where order or completeness matters (deploys, migrations, releases, runbooks).
- None of the above: it stays.

**Test 2, is it a fact or a prescription?** A fact tells the agent what will happen and leaves the choice open: "the dark theme redefines the colour tokens, so raw colours break it". A prescription pushes all future work toward one shape: "style only with the shared components", "optimize the default view for 95% of usage". Facts stay. Prescriptions are the owner's call (step 3), because only they know whether uniformity or freedom matters more in this repository.

## How a kept line should read

This applies to every line that survives, including lines you move and lines in the group that always stays.

- **Drop the emphasis.** IMPORTANT, MUST, CRITICAL, words in capitals and bold warnings were written for models that under-followed instructions. A current model reads them as a signal to try harder everywhere, not as a clearer rule. Write the rule plainly; if it seemed to need emphasis, it needs its reason instead.
- **Say when it applies.** "Never", "only" and "always" get applied to cases the rule was not written for. Narrow the rule to the situation it is about: not "never edit generated files" but "files under `src/gen/` are overwritten by `npm run gen`; change the generator instead". Narrow only where the code or the line itself shows the scope; if it does not, leave the wording and ask in step 3. Never narrow a security, money, deployment or data rule without the owner's answer: give it its reason and leave its reach alone.
- **Give the reason when you know it.** A rule with its reason lets the agent handle the case the rule did not foresee. If you cannot find the reason, do not invent one; the line goes to step 3.

These three edits and plain words for jargon are the only rewording. Keep every fact, number, name and condition the line carried, and do not restyle sentences that need none of the three: a phrase may carry history, and a restyled diff is harder to review.

## What always stays

Do not propose removing these, however the tests come out:

- Security and tenant or permission boundaries, money and accounting rules, deployment authorization, database and backup safety, secrets handling.
- Facts the code cannot tell an agent: a local sign-in shortcut, "the dev database is a copy of production", a credential that is committed on purpose, which command writes into shared data.
- The owner's stated preferences about how work is done (how to merge, when to ask).

A line in this group still gets the treatment above, and jargon is a cost too; say the same thing in plain words.

## Before starting

1. Check the working tree and say what is already uncommitted, so your changes are not mixed with someone else's.
2. Check whether other branches or worktrees have edited the instruction files (`git log --all --oneline -- AGENTS.md CLAUDE.md`). A branch that changed a line you are about to move will conflict later; note it now and carry its change to the line's new home when it merges.
3. Tell the user the order of work below in two or three lines. Commit only when asked, and leave pushing to the user: the trim is theirs to review first.
4. If the user runs Claude Code, say that `/doctor prompt-audit` (after `claude update`) audits CLAUDE.md and skills for patterns current models no longer need. It is theirs to run; if they do, treat its findings as candidates for the two tests, not as decisions.

## Step 1: Measure

Run the bundled script from the repository root:

```
node <skill-dir>/measure.mjs
```

It lists the files that load into every task (following `@imports`), every other markdown folder with sizes, and files that look like dated history. Size only costs anything in the first group. Everything else is free until an agent opens it, so for those files the question is whether they help when opened, not how big they are.

Report the numbers before changing anything.

Sizes show what the instructions cost, not whether agents still do the work well without the cut lines. Offer the user a small behaviour baseline, and say first that it costs two to four extra agent runs; skip it if they decline.

1. Pick one or two ordinary commits from the recent log (a bug fix, a small change) whose result the repository's tests can judge.
2. For each, create a throwaway worktree at the commit's parent (`git worktree add <dir> <sha>^`), then copy the current instruction files and docs from the working tree over it. Uncommitted edits do not reach a new worktree, and the "after" run in step 8 needs them.
3. Run `claude -p "<the task, described without the fix>" --output-format json` there, with the same model and effort both times, and a permission setting the user has agreed to that lets it edit and run the tests (for example `--permission-mode acceptEdits --allowedTools "Bash(<test command>)"`).
4. Record whether the tests pass, and the `total_cost_usd` and `num_turns` the run reports.

## Step 2: Cut the always-loaded file

Work through the file with Test 1. In practice the content sorts into five piles:

| Pile | What to do |
| --- | --- |
| Restates the code or default behaviour | Delete |
| Enforced by an existing check | Delete; if useful, keep one line saying the lint enforces the mechanical rules |
| Area-specific rule | Move to that area's doc, same meaning |
| Long doc table | Move the per-feature rows to an index file (`docs/README.md`); keep only the rows for cross-cutting docs |
| Prescription, or a rule whose reason you cannot find | Hold for step 3 |

Whatever else goes, the always-loaded file keeps one line naming the commands that must pass before work is reported done. If it has none and the repository has a lint or test command, add that line.

Moving beats deleting whenever a rule might be there because something once went wrong. The rule keeps its meaning and loads only when relevant. If there is no natural home, two convention docs (one for UI work, one for server work) with clear `Use this when ...` openers are enough.

For the two or three rules that are both costly to miss and invisible to checks, keep a one-line version in the always-loaded file even after moving the detail.

Verify before deleting a line as "enforced": find the check and confirm it runs in the normal lint or test command. Verify before moving a line that its facts are still true; a stale rule should be fixed or dropped, not relocated.

## Step 3: Ask about the owner's calls, once

Collect everything that is a matter of taste or has an unknown history, and put it to the user as one batch. For each item give the line, what it constrains, and your recommendation. Typical items:

- Styling and layout rules, design philosophy lines, "always use component X". Besides keep or delete, offer a third option: "match the surrounding code".
- Rules about how to work that Test 1 could not classify (how much to validate, when to open a browser). Recommend removing them unless the owner can name the failure they prevent; a wish to approve something is a reason, and the line stays.
- Subagent definitions (`.claude/agents/`) that mirror team roles, and lines that require using them. Recommend keeping only those that hold a boundary (a restricted toolset) or that the owner finds useful.
- Rules that guard old data or a migration that may be long finished.
- Checks that enforce taste. A lint limits an agent more than a written rule does, because it cannot be reasoned with. List these beside the written rules.
- Whether to keep capitalised emphasis out of the instruction file with a check (step 7).

For each rule the owner keeps, ask when it applies and why, and write the answer into the line.

Removing a check is different from removing a rule. Before deleting any check, say what it protects against and what will silently pass afterwards. Some checks that look like taste guard a real failure (a class name with no styles renders an unstyled element). Let the user decide with that in front of them, and when they decide, do it fully: delete the script, its tests, its baseline, and every comment or doc line that says it exists.

## Step 4: Move history out of the live docs

Release notes, delivered plans, dated investigations and one-off migration notes are history. Left in the docs folder they drown every search. Move them with the bundled script, which uses `git mv` and repairs links to and from the moved files:

```
node <skill-dir>/archive-docs.mjs --to docs/archive/releases --dry docs/release-*.md
node <skill-dir>/archive-docs.mjs --to docs/archive --frozen migrations docs/old-plan.md docs/other-plan.md
```

Run with `--dry` first. Pass `--frozen <path>` for any folder whose files must not change byte for byte, such as applied database migrations whose hashes are recorded; their comments keep the old path.

- Archive without asking: dated release notes, and plans whose own status line says delivered, shipped or shelved.
- Ask first: plans with many inbound references, plans that say "archive once follow-ups are done", and anything that might still be the design reference for unbuilt work.
- Archive, do not delete. History stays reachable and code comments that cite it still resolve.
- If something keeps writing new history into the live folder (a release procedure, a habit), fix the instruction that says where it goes.

## Step 5: Turn mechanical rules into checks

A rule that a pattern can detect should be a check, so it stops costing context and cannot be forgotten.

1. Count current violations of each candidate first.
2. Zero violations: add the check now. Put it in the repository's existing lint entry point, with a failure message that says what to write instead, and a small test.
3. Some violations: do not add a baseline file to hide them. Propose the cleanup as its own task; the check follows once the code is clean. Many "violations" will turn out to be legitimate, which is itself worth knowing before a rule is enforced.
4. Then shorten or delete the prose the check replaces.

Not everything is checkable. Rules about permission boundaries or money usually need behaviour tests per feature; leave them written.

## Step 6: Fact-check the area docs

Expect corrections more than size. Area docs are usually tighter than they look, because most of their content is business rules the code cannot explain. The real finding is stale statements: a command that names the wrong container, a feature described as "planned" that shipped, an enum value that no longer exists.

This step reads a lot of code, so say what it will cost before starting, and prefer a cheaper model for it. Split the docs by area and give each batch the brief in [factcheck-brief.md](factcheck-brief.md), either to subagents on a cheaper model (each batch edits only its own files, so they can run side by side) or inline one area at a time. Do not run anything else that rewrites docs while batches are in flight.

When the batches report:

- Spot-check a few of the claimed corrections against the code yourself.
- Collect the "could not tell which side is right" items. Some are real bugs; pass them to the user as findings, do not fix them here.
- Scope the "never", "always" and "only" rules the batches listed where the code makes the scope clear; ask the user about the rest in one batch, as in step 3.
- Plan-shaped docs for built work shrink the most: the narrative goes, the resulting rules stay, and unbuilt parts are gathered under one "Not built" heading.

## Step 7: Stop it growing back

Wire the bundled audit into the repository's docs lint:

```
node <skill-dir>/instructions-audit.mjs --instructions AGENTS.md --max-bytes 8000 --index docs/README.md
```

Copy the script into the repository so the check does not depend on this skill being installed. It fails when the instruction file passes the size cap, when it names a doc that does not exist, when an index links to a missing file, or (with `--indexed-dir`) when a file in a folder has no row in that folder's index. Set the cap about a quarter above the final size: room for a few lines, not for a relapse. Add `--no-emphasis` if the owner agreed in step 3 to keep capitalised emphasis out; it then also fails on IMPORTANT, MUST, NEVER and the like outside code and quotes, and a trailing `<!-- emphasis-ok -->` exempts a line where the capitals are literal.

Replace any "keep this file lean" essay in the instruction file with two sentences that point at the check and say how to handle a new mistake: try a check first, then higher effort, and add a rule only with when it applies and why.

## Step 8: Verify and report

- Run the repository's docs lint and formatter, and the lint for any code you touched.
- Confirm no relative link or anchor in the live docs is broken.
- If you moved rules out of the always-loaded file, grep for one distinctive phrase from each to confirm it landed somewhere.
- If you took a baseline, repeat it the same way with the trimmed files copied in. One run is noisy: rerun a task that now fails or costs much more before drawing a conclusion. If it repeats, read the transcript for the fact the agent lacked and restore that line, with its scope and reason. If the work was only shallower, tell the user to try higher effort before putting instructions back.

Report with a before and after size table (and the baseline results, if you took them), then: what moved where, what was deleted outright, what you left in place and why, and anything the fact-check flagged as a possible bug. State plainly what is uncommitted.

## Things that went wrong the first time

- **Estimating the area docs as bloated.** They were mostly rules. Present step 6 as a fact-check so the user's expectation is right.
- **Fanning out on the most expensive model.** Reading 60 docs and the code behind them is volume work. Use a cheaper model and say so first.
- **A stale generated file after touching code comments or pages.** If the repository checks generated files (route maps, snapshots), rerun those generators before calling lint green.
- **Listing the docs folder as a substitute for an index.** It only works after step 4; before that the folder is mostly history.
- **Treating the file's size as the goal.** After the first big cut, each further line removed saves little. Stop when every remaining line prevents a specific expensive mistake, and tell the user that is where you are.
