# Security Policy

Paperly stores private documents and their content. Security reports are taken seriously and handled with priority.

## Reporting a vulnerability

**Do not open a public issue, pull request or discussion for a vulnerability.**

Report it privately to the repository owner, [@SebastianUrdaneguiBisalaya](https://github.com/SebastianUrdaneguiBisalaya), through the contact at [sebastianurdanegui.com](https://sebastianurdanegui.com). Include:

- What is affected (route, task, package) and the impact.
- Steps to reproduce, or a proof of concept.
- Any logs, request IDs or Trigger.dev run IDs that help.

What to expect:

- Acknowledgement within **3 business days**.
- An assessment and a fix plan within **10 business days**.
- Credit in the fix, if you want it, once it is released.

Please give us reasonable time to fix the issue before sharing it with anyone, and do not access, change or delete data that is not yours while testing.

## Supported versions

Only the latest deployment of `main` is supported. Fixes are not backported.

## Scope

In scope:

- Access to another user's workspaces, documents, conversations, reports or usage.
- Authentication or session bypass, including two-factor.
- Getting presigned URLs, run tokens or stream tokens for resources you cannot access.
- Prompt injection inside documents that leaks data from other workspaces or triggers actions the user did not ask for.
- Bypassing plan limits or credits.
- Exposure of secrets, API keys or internal errors.

Out of scope:

- Denial of service, load or volume testing.
- Social engineering and physical attacks.
- Vulnerabilities in third-party services (AWS, Neon, Trigger.dev, Groq, OpenAI, Resend) that are not caused by how Paperly uses them; report those to the vendor.
- Missing best-practice headers with no demonstrated impact.

## Security model

### Identity

- Authentication is handled by Better Auth (email with password and OTP, Google, two-factor).
- The `userId` always comes from the server session. No endpoint accepts a `userId` from the client.

### Authorization

- Every route that touches workspace data calls `requireWorkspaceAccess(userId, workspaceId, permission)` first.
- Every query is then filtered by that `workspaceId`; a resource ID alone is never enough.
- Non-members, malformed IDs, missing resources and workspaces being deleted all answer **404**, so a resource's existence is never revealed. Members whose role lacks a permission get **403**.
- Roles (`owner`, `admin`, `member`, `viewer`) are defined in one permission matrix in `packages/auth/src/authorization`.

### Files

- File bytes never pass through the web server. The browser uploads with a presigned POST that enforces the content type and the exact size, and reads with short-lived presigned GETs.
- All objects are private and live under `private/workspaces/{workspaceId}/`. Keys are built from validated IDs, so path traversal is rejected.
- An upload is accepted only after the server confirms the object exists with the signed size. The SHA-256 is computed on the server.
- Temporary page renders and figure images are deleted when processing ends or fails. Deleting a document or workspace deletes its S3 objects by prefix. Abandoned uploads are removed hourly.

### Background tasks

- Trigger.dev payloads carry IDs only; tasks load and validate everything from the database.
- Realtime progress and revision streams are read with read-only tokens scoped to one run or one document tag, that expire after 1 hour.

### AI

- Retrieval is always limited to one workspace, so a model never sees content from another workspace.
- Images reach the model by presigned URL; model output is validated with Zod before it is stored.
- Chat tools act only within the caller's workspace and permissions.
- Provider error details are logged, not shown to users.

### Data and input

- All external input (bodies, params, model output, environment) is validated with Zod.
- Database access goes through Drizzle with parameterized queries.
- Every AI call is recorded in `usage_events`, and quotas are checked before any processing request.

### Secrets

- Secrets are provided through environment variables (see `.env.example`) and are never committed. `.env` files are git-ignored.
- AWS credentials are optional in favor of the default credential chain (for example an IAM role).
