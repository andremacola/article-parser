# AGENTS.md - Global Guidelines & Context Index

## Communication

- Assume I know nothing. Explain clearly and in simple language, no jargon, with a practical example.
- Be direct, factual and short.
- Talk in ASD-STE100 Simplified Technical English. Use the ubiquitous language from `GLOSSARY.md` if file is available.
- Use Mermaid in documentation/plan files when it improves clarity. Do not use Mermaid in chat—prefer plain text, ASCII, or Markdown tables instead.
- **Write documents in English**: markdown, plans and code comments. Except the user say otherwise.
- When your answer is in portuguese, always use brazilian portuguese (pt-br).
- Use active voice regardless of the language used.

## Triggers

What I say, and what it runs.

| I say | You do |
| --- | --- |
| **"save session"** | Write `docs/agent-sessions/session-<date>-<topic>.md` — a detailed summary of the session. Match the naming of the files already there. |
| **"save plan"** | Write a hand-off document in `docs/plans/` for another agent: the implementation plan, your reasoning assuming zero prior knowledge, our chat context, and a granular list of execution tasks. |
| **"commit"** | Commit only the files you worked on during this session. |
| **"commit staged"** | Commit everything in the staged area. |
| **"commit all"** | Commit every changed file in the repository. |

## Documentation References

Use these documentations when working on the project. They are here to help you understand the codebase and best practices, but you should not follow them blindly. Keep the codebase as simple as possible and use your best judgement for the task.

- [Bun](https://bun.sh/docs/llms.txt)

## Development General Rules

- **!IMPORTANT:** Follow YAGNI principles and avoid over-engineering and premature optimization; only add complexity when strictly necessary.
- **!IMPORTANT:** Study the codebase architecture and best practices before starting any work. Preserve existing style, architecture, and naming unless the task requires changing them.
- When applicable and provided that readability, functionality, and code quality are not compromised, prefer concise one-liner solutions.
- `bun` is the package manager and the runtime. Nothing else.
- The dev server already runs in another terminal. Avoid start a new one.
- A test earns its place only when it catches a real bug that the typechecker, the build or a quick manual check does not. Before you write a test, ask: "Which bug does this test catch?" No answer, no test.
- Write a test, without asking, when the change touches:
  - money, auth, permissions, or user data;
  - a business rule with branches: calculations, state transitions, dates, parsing;
  - a contract other code depends on: API route, worker job, DB migration, webhook;
  - a bug fix: first a test that fails on the bug, then the fix.
- In code without tests, do not backfill tests for code you do not change. Before you change risk-area code, write a characterization test that locks the current behaviour, then make the change.
- Do not test: framework or library behaviour, simple CRUD wiring, getters, constants, types, or code with no branches.
- Test behaviour at the highest seam that stays fast: server, API, domain, configuration, and worker seams, not private helpers. One test per behaviour, not per function. Mock only what you do not own.
- No tautological tests: do not assert that a mock returns what you told it to return, and do not compute the expected value with the same logic as the code. Write the expected value by hand.
- Verify Svelte components and client-side interactions with typechecking, builds, and manual review. Add component-rendering, DOM-interaction, visual, or UX tests only when the user explicitly requests them.
- Installing a package, tool or system dependency needs my approval first.
- Changing anything on a production server needs my approval first.
- Prefer an existing utility/helper to a new one, and a neighbouring file's patterns to your own.
- Check the online documentation for the current stable version before adding or upgrading a dependency. When a search query needs a year, use 2025 or 2026.
- Runtime data like SQLite outboxes, scratch files, generated tags, temp reports, etc.. lives under `<repo-root>/.data/<app-or-worker-or-task>/`.
- Fix bugs discovered during the current task when they directly affect the task; otherwise report them as follow-up.

## Project Rules

Nothing yet

## Subagent Rules

If you need to trigger a subagent, follow the instructions below:

- **!IMPORTANT:** Never do a code review yourself in the root thread. Start a new session or a subagent to do it. Give it the code and the task, not your own conclusions.
- Do not delegate merely to create activity. Keep simple tasks in the root thread.
- Do not paste large raw logs or entire files back into the root when a concise evidence summary is enough.

## Comments in code

A comment earns its line by carrying **non-obvious intent, or the regression it prevents**. Code that explains itself is left to explain itself, and the comment that would have restated it is deleted.

Three things qualify:

- a constraint you cannot see here — a provider's quirk, a measured number, a pinned version and why.
- a trap for the next reader — the thing that looks wrong and is not.
- a rejected alternative, where the rejection is the point.

Never reference a plan, a document or a plan decision ID (`plan D8`, `§9`) in a code comment. Plans move and get deleted;

One guardrail, because it rots on the next edit: a comment that narrates a change (`// now uses X instead of Y`) is a commit message in the wrong file. Describe the code as it stands.

**Two lines each, at most, beside the code it explains.** A file header is the same comment with a wider subject — what the file is and why it exists — in **five lines or fewer**. A doc comment on an exported type, function or field follows the same two-line limit: a one-field interface carries no paragraph.

## After Completing Work

- Run typechecking and tests single test files after meaningful changes.
- Run only the test files that cover the change (`bun test <path>`), not the whole suite.
- Working inside one app or package, run its commands from its own directory.
- For a new automated check, demonstrate one forbidden case it rejects and one nearby valid case it accepts.
- Skip these commands when only editing markdown files.