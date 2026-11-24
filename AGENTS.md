# AGENTS.md

Rules for any agent working in this repository. Follow them exactly.

## Paperly context

- Paperly is a platform to talk with your documents, with memory.
- A workspace accumulates multiple files over time in a single context.
- RAG chat cites and highlights the source blocks of every answer.
- Chat history is kept.
- Text reports can be exported to PDF.
- No PDF editing.
- One user per workspace today; the data model already supports members for later.

## Architecture

- Backend = Next.js API routes in `apps/web`.
- Heavy work runs only in Trigger.dev tasks (`packages/trigger`).
- Logic lives in `packages/*`, grouped by feature folders.
- `apps/*` only wires packages together; no business logic there.

## Document pipeline

1. The client uploads directly to S3 with a presigned POST.
2. A Trigger.dev task starts the processing.
3. Digital pages → blocks with pdf.js (no AI).
4. Scanned or unreadable pages → the same blocks with a vision LLM.
5. Figures → described by an LLM.
6. Blocks → chunks + embeddings (pgvector on Neon).

- Blocks are the source of truth; Markdown is derived from them.

## TypeScript

- End-to-end typing.
- Writing `any`, `unknown` or `never` is forbidden (enforced by the Biome plugin).
- External data always goes through Zod; types are inferred from Zod schemas.
- Public package APIs return `{ ok, data } | { ok, error }` results instead of throwing.
- Errors are typed and carry a `code`.
- No `as` unless justified in a comment.
- Use `readonly` in public types.

## Monorepo

- Every package exports `src/index.ts`.
- Every package has a `typecheck` script.
- Dependencies use the root catalog (`catalog:`).
- One package per domain; one folder per feature inside a package.
- No circular dependencies between packages.
- `apps/web` never imports `@paperly/pdf`, `@paperly/ocr` or `@paperly/report`.

## Next.js

- API routes are thin: validate, authorize, delegate.
- Responses use the `@paperly/api` envelope.
- Chat responses are streamed.
- Never receive or return file bytes; use presigned URLs only.
- UI uses Server Components by default.

## Memory and performance

- No file buffers in Next.js.
- Trigger.dev payloads carry IDs only.
- Documents are processed page by page.
- Images are sent to the LLM by presigned URL.

## Security

- `userId` always comes from the Better Auth session (`/me`-style endpoints); never accept a client-provided `userId`.
- Call `requireWorkspaceAccess` first, then filter every query by `workspaceId`.
- Resources the user cannot access return 404.

## Tests

- Use `bun test`.
- Test only the most relevant functions.
- Tests are fully local: no network, no third-party APIs.

## Way of working

- Do not add code that was not requested; propose ideas and wait.
- Before building something large, look for a third-party library, suggest it and wait for approval before installing it.
- Never install Playwright or Puppeteer; the user does visual testing.
- UI: look for the component in `packages/ui`; if it does not exist, tell the user (they add shadcn components). Never create it.
- Issues, commits and PRs always go through the `github` skill, written in English.
- Before writing Trigger.dev code, load the relevant Trigger.dev skill (see `CLAUDE.md`).
