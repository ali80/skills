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

Apply these to every line. They are the whole method; the steps below are just the order to apply them in.

**Test 1, is it needed?** Would a capable agent get this wrong after reading the code, and would the mistake pass the checks?

- The code shows it (stack, folder layout, where the router lives): delete it.
- A check already rejects the mistake: delete it; the check's message does the teaching.
- A check could reject it: add the check, then delete it (step 5).
- It matters only in one area: move it to that area's doc, wording unchanged.
- It is default agent behaviour (do not commit secrets, do not revert unrelated changes): delete it.
- None of the above: it stays.

**Test 2, is it a fact or a prescription?** A fact tells the agent what will happen and leaves the choice open: "the dark theme redefines the colour tokens, so raw colours break it". A prescription pushes all future work toward one shape: "style only with the shared components", "optimize the default view for 95% of usage". Facts stay. Prescriptions are the owner's call (step 3), because only they know whether uniformity or freedom matters more in this repository.

## What always stays

Do not propose removing these, however the tests come out:

- Security and tenant or permission boundaries, money and accounting rules, deployment authorization, database and backup safety, secrets handling.
- Facts the code cannot tell an agent: a local sign-in shortcut, "the dev database is a copy of production", a credential that is committed on purpose, which command writes into shared data.
- The owner's stated preferences about how work is done (how to merge, when to ask).

A line in this group can still be reworded. Jargon is a cost too; say the same thing in plain words.

## Before starting

1. Check the working tree and say what is already uncommitted, so your changes are not mixed with someone else's.
2. Check whether other branches or worktrees have edited the instruction files (`git log --all --oneline -- AGENTS.md CLAUDE.md`). A branch that changed a line you are about to move will conflict later; note it now and carry its change to the line's new home when it merges.
3. Tell the user the order of work below in two or three lines. Commit only when asked; never push.

## Step 1: Measure

Run the bundled script from the repository root:

```
node <skill-dir>/measure.mjs
```

It lists the files that load into every task (following `@imports`), every other markdown folder with sizes, and files that look like dated history. Size only costs anything in the first group. Everything else is free until an agent opens it, so for those files the question is whether they help when opened, not how big they are.

Report the numbers before changing anything.

## Step 2: Cut the always-loaded file

Work through the file with Test 1. In practice the content sorts into five piles:

| Pile | What to do |
| --- | --- |
| Restates the code or default behaviour | Delete |
| Enforced by an existing check | Delete; if useful, keep one line saying the lint enforces the mechanical rules |
| Area-specific rule | Move to that area's doc, same wording |
| Long doc table | Move the per-feature rows to an index file (`docs/README.md`); keep only the rows for cross-cutting docs |
| Prescription, or a rule whose reason you cannot find | Hold for step 3 |

Moving beats deleting whenever a rule might be there because something once went wrong. The rule keeps its wording and loads only when relevant. If there is no natural home, two convention docs (one for UI work, one for server work) with clear `Use this when ...` openers are enough.

For the two or three rules that are both costly to miss and invisible to checks, keep a one-line version in the always-loaded file even after moving the detail.

Verify before deleting a line as "enforced": find the check and confirm it runs in the normal lint or test command. Verify before moving a line that its facts are still true; a stale rule should be fixed or dropped, not relocated.

## Step 3: Ask about the owner's calls, once

Collect everything that is a matter of taste or has an unknown history, and put it to the user as one batch. For each item give the line, what it constrains, and your recommendation. Typical items:

- Styling and layout rules, design philosophy lines, "always use component X".
- Rules about how to work (how much to validate, when to open a browser) that are advice, not facts.
- Rules that guard old data or a migration that may be long finished.
- Checks that enforce taste. A lint limits an agent more than a written rule does, because it cannot be reasoned with. List these beside the written rules.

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
- Plan-shaped docs for built work shrink the most: the narrative goes, the resulting rules stay, and unbuilt parts are gathered under one "Not built" heading.

## Step 7: Stop it growing back

Wire the bundled audit into the repository's docs lint:

```
node <skill-dir>/instructions-audit.mjs --instructions AGENTS.md --max-bytes 8000 --index docs/README.md
```

Copy the script into the repository so the check does not depend on this skill being installed. It fails when the instruction file passes the size cap, when it names a doc that does not exist, when an index links to a missing file, or (with `--indexed-dir`) when a file in a folder has no row in that folder's index. Set the cap about a quarter above the final size: room for a few lines, not for a relapse.

Replace any "keep this file lean" essay in the instruction file with two sentences that point at the check.

## Step 8: Verify and report

- Run the repository's docs lint and formatter, and the lint for any code you touched.
- Confirm no relative link or anchor in the live docs is broken.
- If you moved rules out of the always-loaded file, grep for one distinctive phrase from each to confirm it landed somewhere.

Report with a before and after size table, then: what moved where, what was deleted outright, what you left in place and why, and anything the fact-check flagged as a possible bug. State plainly what is uncommitted.

## Things that went wrong the first time

- **Estimating the area docs as bloated.** They were mostly rules. Present step 6 as a fact-check so the user's expectation is right.
- **Fanning out on the most expensive model.** Reading 60 docs and the code behind them is volume work. Use a cheaper model and say so first.
- **A stale generated file after touching code comments or pages.** If the repository checks generated files (route maps, snapshots), rerun those generators before calling lint green.
- **Listing the docs folder as a substitute for an index.** It only works after step 4; before that the folder is mostly history.
- **Treating the file's size as the goal.** After the first big cut, each further line removed saves little. Stop when every remaining line prevents a specific expensive mistake, and tell the user that is where you are.
