# Contributing to Paperly

Paperly is source-available under the PolyForm Noncommercial License 1.0.0 (see [LICENSE](LICENSE)). Contributions from anyone are welcome; read [Contribution license](#contribution-license) before opening a pull request.

Read [README.md](README.md) first: it explains how the product works. The rules for automated agents are in [AGENTS.md](AGENTS.md); they apply to humans too.

## Workflow

1. **Every change starts with an issue.** Describe only what was asked, with acceptance criteria and a step-by-step checklist. Large work gets a parent issue with sub-issues; each issue maps to one branch and one PR.
2. **Branch from an up-to-date `main`**, one branch per issue: `type/<issue-number>-short-title`, e.g. `feat/12-add-installer`.
3. **Commit** with [Conventional Commits](#commits).
4. **Open a PR to `main`** that copies the issue checklist, explains how it was tested, and ends with `Closes #<issue-number>`.
5. **The owner reviews and merges.** Never merge your own PR, push to `main` or force push.

Issues, commits and PRs are written in English.

Before building something large, look for a well-maintained library and propose it in the issue before installing it. Do not add code that was not requested; propose the idea instead.

## Contribution license

By opening a pull request you confirm that you wrote the contribution, or otherwise have the right to submit it, and you agree to these terms:

- You keep the copyright of your contribution.
- You grant the copyright holder, Sebastian Marat Urdanegui Bisalaya, a perpetual, worldwide, non-exclusive, royalty-free and irrevocable license to use, copy, modify, distribute, sublicense and relicense your contribution, including for commercial purposes and under licenses other than the one of this repository.
- Everyone else receives your contribution under the repository's license.

## Commits

Format: `type(scope): subject`

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Subject: imperative, lowercase, no trailing period; header at most 72 characters.
- Optional body explains what and why.
- Breaking changes: `!` after the type/scope and a `BREAKING CHANGE:` footer.

Examples: `feat(chat): store tool calls in the history`, `fix(rag): keep chunks inside one page`.

## Local setup

```bash
bun install
cp .env.example .env
bun run db:migrate
bun run dev:web
bunx trigger.dev@latest dev
```

Git hooks (Husky) run automatically:

- **pre-commit**: `biome check` on staged files.
- **pre-push**: `bun run typecheck` and `bun run test`.

Run `bun run check` to fix lint, formatting and import order.

## Architecture rules

- **Logic lives in `packages/*`**, one package per domain and one folder per feature inside it. `apps/*` only wires packages together.
- **API routes are thin**: validate with Zod, authorize, delegate to a package, answer with the `@paperly/api` envelope.
- **Heavy work runs only in Trigger.dev tasks** (`packages/trigger`). Task payloads carry IDs only.
- **No file bytes in Next.js.** Upload and download through presigned S3 URLs. Documents are processed page by page; images reach the LLM by presigned URL.
- **Blocks are the source of truth**; Markdown, chunks and citations are derived from them.
- `apps/web` never imports `@paperly/pdf`, `@paperly/ocr` or `@paperly/report`. It triggers tasks through `@paperly/trigger/contracts`.
- No circular dependencies between packages.
- UI uses Server Components by default. Chat responses are streamed.
- Before writing Trigger.dev code, read the matching skill in `.claude/skills/`.

## Code rules

- End-to-end TypeScript. `any`, `unknown` and `never` are forbidden (enforced by a Biome plugin).
- External data always goes through Zod; types are inferred from the schemas.
- Public package APIs return `{ ok, data } | { ok, error }` instead of throwing. Errors are typed and carry a `code`.
- No `as` unless a comment justifies it.
- Public types use `readonly`.
- Every package exports `src/index.ts`, has a `typecheck` script, and takes its dependencies from the root catalog (`catalog:`).

## Security rules

- `userId` always comes from the Better Auth session; never accept it from the client.
- Call `requireWorkspaceAccess` first, then filter every query by `workspaceId`.
- Resources the user cannot access return **404**.

See [SECURITY.md](SECURITY.md) for the full model.

## UI

Use the components in `packages/ui`. If a component is missing, ask the owner to add it (shadcn); do not create it yourself.

## Tests

- Use `bun test`.
- Test the most relevant functions: pure logic, parsing, permissions, limits, chunking, ranking.
- Tests are fully local: no network, no third-party APIs. Use the mocks in each package's `testing/` folder.
- Do not add Playwright or Puppeteer; visual testing is done by hand.

## Pull request checklist

- [ ] Linked issue, and the PR ends with `Closes #<issue-number>`.
- [ ] `bun run lint`, `bun run typecheck` and `bun run test` pass.
- [ ] No business logic in `apps/web`.
- [ ] New routes call `requireWorkspaceAccess` and filter by `workspaceId`.
- [ ] No file bytes in routes; task payloads carry IDs only.
- [ ] Database changes include a generated migration (`bun run db:generate`).
- [ ] New environment variables are added to `.env.example`.
