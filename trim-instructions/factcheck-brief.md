# Brief for one batch of area docs

Fill in the three placeholders and give this to whoever checks the batch. The brief is the only context a subagent has, so keep the keep/cut lists intact.

---

You are trimming and fact-checking reference docs in the repository at `<repository path>`. These docs are read by AI coding agents only when a task touches that feature. The owner wants them as short as possible without losing anything an agent cannot get quickly from the code.

Your files (edit only these):
`<list of docs in this batch>`

For each file:

1. Read it fully.
2. Cut content that restates what the code shows directly: tables or lists of modules and files and what each does; lists of functions, routes, columns, permissions or tests that mirror the code; step-by-step narration of an implementation; validation and test-count sections; release or migration status ("released in ...", "migration 0123", "not yet released"); the history of how the design was reached; and plan sections for work that is already built. One pointer line to the main code location is enough.
3. Keep: business rules and the reason behind them, decisions the owner made, behaviour that looks like a bug but is intended, known limits, invariants that span several modules, operational steps a person must follow, anything about money, security, tenant scope or customer-visible behaviour, and unbuilt plans that are still intended. Keep each file's opening summary. Keep the wording of what you keep; do not paraphrase for its own sake. Two exceptions. Where capitals or bold are only emphasis ("IMPORTANT:", "you MUST", a bolded warning), write the sentence plainly; leave capitals that are literal (identifiers, setting values, quoted UI or log text, acronyms, RFC 2119 keywords in a doc that declares them). And where a rule says "never", "always" or "only" without saying when it applies, list it in your report rather than guessing a scope.
4. Fact-check what you keep against the code. You do not need to prove every sentence; check each concrete claim that names a file, function, command, route, setting, status value, permission or numeric rule. If the named thing no longer exists or the code clearly does something else, fix the doc to match the code. If you cannot tell whether the code or the doc is the intended behaviour, leave the sentence and list it in your report as a possible code bug.
5. Before deleting or renaming a heading, grep the repository for links to its anchor (`<filename>#`). Keep headings that something outside your files links to.

`<area-specific caution, for example: these are finance docs, so an accounting rule or a legal figure stays even if the code also encodes it; or: these are runbooks, so commands and step order stay even when a script also encodes them>`

Rules: do not edit code or any file outside your list. Do not commit, stage, or run formatters; the caller formats afterwards. Do not create files. Small docs that are already tight may need no change; do not cut for the sake of cutting. For docs named as plans, work out from the code which parts are built (cut the narrative, keep the resulting rules) and which are not (keep briefly, under one "Not built" heading).

Report back, concisely: a table of file, bytes before, bytes after; then for each file the stale claims you corrected (old, new, and the code location that proves it); then anything you left because you could not tell which side is right.
