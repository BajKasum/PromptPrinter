# Architecture

A map of the code for someone about to open their first pull request: where things live, what may import what, and
what happens when a message is sent. It takes about ten minutes to read. How to set up and contribute is in
[CONTRIBUTING.md](../CONTRIBUTING.md).

PromptPrinter is one Next.js app (App Router, React, strict TypeScript) with Supabase for sign-in, database and file
storage, and Redis (Upstash) for counters. Finn, the assistant, turns an idea into a finished prompt. The terminal app
in `cli/`, the browser extension in `extension/` and the VS Code extension in `vscode/` are separate packages.

## 1. Folder map

`@/` in an import stands for `src/`.

| Folder | What lives there | What does not |
| --- | --- | --- |
| [`src/app/`](../src/app) | Routing: pages, layouts, route handlers | Logic that a feature or `src/server/` could hold |
| `src/app/(marketing)/` | Public pages: landing page, help, guide, legal texts | Anything that needs an account |
| `src/app/(app)/` | Pages for signed-in users: chats, projects, prompts, settings, usage | |
| `src/app/(auth)/` | Sign-in, sign-up, password reset | The callback for links in emails: that is `src/app/auth/callback/` |
| `src/app/api/` | Route handlers, one folder per endpoint | |
| [`src/features/`](../src/features) | One folder per product area: `auth`, `chat`, `marketing`, `projects`, `prompts`, `settings`. Inside: `components/`, `lib/` and, where needed, `hooks/` | Code that two features need |
| [`src/shell/`](../src/shell) | The frame around the signed-in app: sidebar, mobile navigation, command palette, list of keyboard shortcuts | The content of the pages |
| [`src/server/`](../src/server) | Code that must never reach the browser: secrets, model access (`llm/`), Supabase clients (`supabase/`), limits and encryption (`security/`), project memory (`brain/`) | React components |
| [`src/shared/`](../src/shared) | Building blocks for everyone: `ui/`, `lib/`, `i18n/`, `brand/`, `motion/`, `providers/`, and the browser's Supabase client in `supabase/` | Anything that knows a feature |
| [`tests/guards/`](../tests/guards) | Rules for the whole repository, written as tests | Tests of a single module: they sit next to it |
| [`tests/benchmark/`](../tests/benchmark) | The quality benchmark for Finn's prompts: requests, criteria, pass mark, measurements ([README](../tests/benchmark/README.md)) | Anything the app imports |
| [`e2e/`](../e2e) | Browser tests (Playwright) | |
| [`cli/`](../cli) | The terminal app and its MCP server: its own npm package without dependencies | Imports from `src/` |
| [`skill/`](../skill) | The `/pp` skill for coding agents, no longer developed | |
| [`extension/`](../extension) | The browser extension for Chrome and Firefox: its own package without dependencies. It only opens `/chats/new#idea=…`, which `src/shared/lib/idea-handoff.ts` reads | Imports from `src/`, requests to the API |
| [`vscode/`](../vscode) | The VS Code extension: saved prompts in the side bar, and new ones from an idea. It uses the terminal app's modules from `cli/src/`, its build copies them into the package | Imports from `src/`, a second copy of sign-in or requests |
| [`supabase/migrations/`](../supabase/migrations) | The database schema as numbered SQL files, with access rules | Changes to a file that has already been applied: add a new one |

Folders in brackets, such as `(app)`, group pages and do not appear in the address.

Two files sit directly in `src/`. [`src/proxy.ts`](../src/proxy.ts) runs before pages and API routes: it turns away
forged cross-origin calls, refreshes the session and sets the Content Security Policy.
[`src/instrumentation.ts`](../src/instrumentation.ts) runs once when the server starts.

## 2. Layer rules

```text
app/  ──►  shell/  ──►  features/  ──►  server/  ──►  shared/
```

A layer may import everything to its right, not only its neighbour, and nothing to its left.

| Code in | must not import from |
| --- | --- |
| `src/shared/` | any other layer |
| `src/server/` | `features/`, `shell/`, `app/` |
| `src/features/<name>/` | another feature, `shell/`, `app/` |
| `src/shell/` | `app/` |
| `src/app/` | other `app/` files through `@/app/…`. Relative paths are fine |

In practice:

- **Two features need the same code:** move it to `src/shared/`.
- **A module needs a feature and the server:** it belongs in the feature. `features/` may import `server/`, never the
  other way round. An example is [`src/features/projects/lib/brain-sources.ts`](../src/features/projects/lib/brain-sources.ts).
- **A new file in `src/server/`** starts with `import "server-only"`. If browser code then reaches it, even through
  other files, the build fails.

Two tests enforce this: [`layer-boundaries.test.ts`](../tests/guards/layer-boundaries.test.ts) and
[`server-only.test.ts`](../tests/guards/server-only.test.ts). The first also rejects import paths that are put together
at runtime, because it cannot check them.

**The exception: `src/app/api/chat/`.** `app/` is meant for routing only, but this folder also holds the steps of a chat
request. They need the chat feature, the projects feature and `server/` together, and only `app/` may import all
three. The guard needs no special case for this; it is an exception to "routing only", not to the import rules.

## 3. The path of a chat request

```text
Browser   chat-composer.tsx ─► use-chat-turn.ts ─► run-chat-turn.ts
                                                        │ POST /api/chat
Server    route.ts                                      ▼
            1  gate.ts          who is asking, is the request valid
            2  allowance.ts     may this account call the model now
            3  turn.ts          build the instructions, save the question
            4  reply-stream.ts  ask the model, stream and save the reply
                    │                                   ▲
                    ▼                                   │ text, piece by piece
          src/server/llm/ ─► retry and failover ─► model provider

Browser   run-chat-turn.ts reads the events ─► turn-state.ts ─► screen
```

**In the browser** ([`src/features/chat/`](../src/features/chat)).
[`components/chat.tsx`](../src/features/chat/components/chat.tsx) puts the screen together.
[`hooks/use-chat-turn.ts`](../src/features/chat/hooks/use-chat-turn.ts) holds the state of a turn (one question and its
reply), with the reducer in [`lib/turn-state.ts`](../src/features/chat/lib/turn-state.ts).
[`hooks/run-chat-turn.ts`](../src/features/chat/hooks/run-chat-turn.ts) sends the request and reads the answer.

**On the server** ([`src/app/api/chat/`](../src/app/api/chat)). [`route.ts`](../src/app/api/chat/route.ts) only sets the
order. Each step returns either its result or a finished `Response`, which ends the request.

1. [`gate.ts`](../src/app/api/chat/gate.ts) checks the session first, then reads and validates the messages and
   attachments. Nothing has been counted or saved yet.
2. [`allowance.ts`](../src/app/api/chat/allowance.ts) applies the limits through
   [`src/server/model-call.ts`](../src/server/model-call.ts): the user's own API key if there is one, otherwise the free
   allowance ([`free-trial.ts`](../src/server/free-trial.ts)), then the hourly limit
   ([`rate-limit.ts`](../src/server/security/rate-limit.ts)) and the daily budget of the server's key
   ([`daily-budget.ts`](../src/server/security/daily-budget.ts)). The counters are in Redis, or in memory during
   development and in a self-hosted installation without Redis. The trial run of a prompt, its translation and the project memory use the same function.
3. [`turn.ts`](../src/app/api/chat/turn.ts) starts from the system prompt in
   [`src/server/system-prompt.ts`](../src/server/system-prompt.ts) and adds the user's "About me" text and the project's
   context. Then it saves the question, **before** the model is asked, so that closing the tab does not lose it.
4. [`reply-stream.ts`](../src/app/api/chat/reply-stream.ts) calls the model, passes the text on as it arrives and saves
   the reply at the end.

Saving is in [`chat-persistence.ts`](../src/features/chat/lib/chat-persistence.ts): `openTurn` for the question,
`completeTurn` for the reply, `rollbackTurn` when the provider fails.

**The model.** [`src/server/llm/index.ts`](../src/server/llm/index.ts) is the only way in, with one file per provider
next to it. [`llm-retry.ts`](../src/server/llm-retry.ts) repeats a call after a brief failure, but only until the first
piece of text has arrived. [`llm-failover.ts`](../src/server/llm-failover.ts) can switch from Z.ai to Gemini during an
outage if the server has keys for both. Without any provider, development answers with a placeholder.

**The answer** is a stream of server-sent events. [`chat-stream.ts`](../src/shared/lib/chat-stream.ts) defines them, and
both sides use that file:

| Event | When |
| --- | --- |
| `meta` | First, with the ids of the chat and the question |
| `status` | An attempt failed and the next one is starting |
| `delta` | A piece of text |
| `done` | The reply is finished |
| `error` | The turn failed (instead of `done`) |

Good to know before you change something here:

- Whatever step 2 reserved has to go back if the turn costs nothing.
  [`route.exits.test.ts`](../src/app/api/chat/route.exits.test.ts) checks every way out.
- If the user stops, the question stays, and so does any text that has already arrived. If the provider fails, the
  question is removed again and returns to the input box.
- A private chat takes the same path but skips saving altogether.
- The terminal app uses the same endpoint. Files listed in [`cli/contract/pins.json`](../cli/contract/pins.json) are part
  of that contract, see [Checks](../CONTRIBUTING.md#checks).

## 4. Data model

The schema is the sum of the files in `supabase/migrations/`. The TypeScript types in
[`database.types.ts`](../src/shared/supabase/database.types.ts) are generated from it
([how](SETUP.md#database-types)).

```text
profiles  (one row per account)
 ├─ projects
 │    ├─ project_files
 │    ├─ project_brains        at most one per project
 │    ├─ conversations         a chat can also stand outside a project
 │    └─ saved_prompts         a prompt too
 ├─ conversations
 │    └─ messages
 │         └─ message_attachments
 ├─ saved_prompts
 │    ├─ saved_prompt_versions
 │    ├─ saved_prompt_tags     joins a prompt and a tag of the same account
 │    └─ prompt_shares         at most one per prompt
 ├─ prompt_tags
 └─ user_api_keys
```

| Table | Holds | Written by |
| --- | --- | --- |
| `profiles` | Name, settings, "About me", admin flag | The database creates the row at sign-up; the user changes name, settings and "About me" |
| `projects` | Name, instructions, structure | The user |
| `project_files` | File details; the content is in the bucket `project-files` | The user |
| `project_brains` | The project memory: facts from one analysis | Service role |
| `conversations`, `messages` | Chats | The user (the chat route works with the user's session) |
| `message_attachments` | Details of photos and files; the content is in the bucket `chat-attachments` | Service role |
| `saved_prompts` | The current text and title of a saved prompt | The user |
| `saved_prompt_versions` | Its history | Only a database trigger |
| `prompt_tags`, `saved_prompt_tags` | An account's own labels, and which prompt carries which | The user |
| `prompt_shares` | The link of a shared prompt | Service role |
| `user_api_keys` | The user's own model keys, encrypted | Service role |

Four more tables have no access for users at all, only for the service role: `cli_sessions` and `cli_device_requests`
(sign-in from the terminal), `mfa_recovery_codes` (second factor) and `security_events` (a log that is only ever added
to).

**Who writes what.** "The user" means a request with the user's own session, from the browser or from a route handler.
Row-level security then limits it to the user's own rows. "Service role" means the server's admin client
([`src/server/supabase/admin.ts`](../src/server/supabase/admin.ts)), which bypasses row-level security. Use it only
where users must not write themselves. Because the browser talks to the database directly, the limits per account are in
the database too ([details](SETUP.md#limits-per-account)).

**Queries name the owner as well.** Row-level security would be enough, but queries for a user's data also filter by
`user_id`. Two guards check part of this: `owner-scoped-reads.test.ts` and `owner-scoped-writes.test.ts`.

**Left over from removed features.** Don't build on these:

- `billing_events`, and in `profiles` the columns `plan` and `subscription_*`: from the time when there was a paid plan.
  Payments are gone, and every account is treated as Free whatever `plan` says.
- `profiles.avatar_url` and the bucket `avatars`: profile pictures can no longer be uploaded.
- `projects.idea`, `projects.audience` and `projects.tools`: from the old generation pipeline, which is gone. Old
  projects may still hold values.

## 5. Where to test what

| What | Where | Command |
| --- | --- | --- |
| Logic and route handlers | `name.test.ts` next to the code, runs in Node | `npm run test` |
| Components and hooks | `name.test.tsx` next to the code, runs in jsdom | `npm run test` |
| Rules for the whole repository | `tests/guards/` | `npm run test` |
| Repository scripts, and checks across several modules | `tests/scripts/`, `tests/systematic/` (shared helpers: `tests/support/`) | `npm run test` |
| How good Finn's prompts are, with a real model | `tests/benchmark/`, started by hand, costs money ([how](../tests/benchmark/README.md#how-to-run-it)) | `npm run benchmark` |
| Flows in a real browser, with a local Supabase | `e2e/`, needs Docker ([how](SETUP.md#end-to-end-tests)) | `npm run test:e2e` |
| The production build in a browser, with a local Supabase | `e2e/prod/`, needs Docker ([how](SETUP.md#browser-test-against-the-production-build)) | `npm run test:e2e:prod` |
| The terminal app | `cli/test/` | `npm test` in `cli/` |
| The browser extension | `extension/test/` | `npm test` in `extension/` |
| The VS Code extension | `vscode/test/`, in CI also inside a real VS Code (`vscode/test/host/`) | `npm test` in `vscode/` |

To run one file or folder: `npx vitest run tests/guards`. The full chain for a pull request is in
[CONTRIBUTING.md](../CONTRIBUTING.md#checks).

The guards are worth knowing, because they fail for reasons outside your own file. They cover, among other things:

- **Structure:** layers, `server-only`, size of files and functions, links in the docs.
- **Access:** which routes accept which kind of sign-in, queries by owner, database rights in the migrations.
- **Lists that must be complete:** cookies, routes, translations, environment.
- **Interface:** text contrast, size of touch targets, headings, page metadata.

## 6. Where things are decided

| Question | Look in |
| --- | --- |
| What else must I change along with this? | ["Rules that are easy to miss"](../CONTRIBUTING.md#rules-that-are-easy-to-miss) |
| Setup, environment, operations, and the reasons behind limits, sign-in, attachments, project memory | [SETUP.md](SETUP.md) |
| Colours, type, motion | [DESIGN.md](DESIGN.md) (German) |
| Docker for development and production | [DOCKER.md](DOCKER.md) |
| Finn's states and pictures | [MASCOT.md](MASCOT.md) (German) |
| Why is it like this, and what was removed? | [CHANGELOG-2026.md](CHANGELOG-2026.md) (German, search for a keyword) |
| Why are the folders cut this way? | [RESTRUCTURE-2026-08-02.md](audits/RESTRUCTURE-2026-08-02.md) (German, a snapshot from that day) |
| Rules for coding agents, and the current state in detail | [CLAUDE.md](../CLAUDE.md) (German) |
| Reporting a vulnerability | [SECURITY.md](../SECURITY.md) |

If this page and the code disagree, the code is right. Please fix the page in the same pull request.
