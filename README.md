# Paperly

**A research workspace that grows with your documents and proves every answer.**

Drop in contracts, papers, manuals or scanned reports as they arrive. Paperly turns all of them into one searchable knowledge base. Ask anything across the whole collection: every sentence of the answer points to the exact passage it came from, highlighted on the original PDF. When you have what you need, turn the conversation into a report that you can edit, revise with AI, version and export.

Paperly does not edit PDFs. Each workspace has one user today; the data model already supports members.

---

## Why Paperly

### Why not just ChatGPT?

A general chatbot is built to _talk_. Paperly is built to _answer from your documents and show the proof_.

|                                  | General chatbot with file upload                                                   | Paperly                                                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Where knowledge lives**        | Files attached to one chat, limited by the context window                          | A workspace that keeps every document and grows over time; each question searches all of them                                          |
| **Proof**                        | Answers may mix your files with general knowledge; finding the source is up to you | Answers use only the retrieved passages; every statement carries a `[n]` that opens the original PDF with the exact blocks highlighted |
| **When the answer is not there** | Often fills the gap with something plausible                                       | Says the documents do not answer it                                                                                                    |
| **Exact terms**                  | Semantic recall can miss codes, names, clause numbers                              | Hybrid search: meaning **and** exact keywords, fused                                                                                   |
| **Scans and figures**            | Varies                                                                             | Scanned pages are read with a vision model; charts and images are described so they are searchable                                     |
| **Output**                       | Text you copy out of a chat                                                        | A versioned report with citations, charts and tables, AI changes you accept or reject, and PDF export                                  |
| **Cost**                         | Flat subscription, opaque usage limits                                             | Monthly credits measured on the real AI cost of each action, visible per call                                                          |

### How is it different from a paper reader?

Tools like [Explainpaper](https://www.explainpaper.com/) help you _read one paper_: highlight a confusing passage and get it explained. Paperly helps you _work across many documents_:

- **One paper vs. a growing collection.** A Paperly workspace accumulates documents over weeks or months, and every question runs over all of them at once.
- **Explaining vs. proving.** Paperly is not about simplifying text; it is about answers you can verify and defend, each one tied to its source blocks.
- **Reading vs. producing.** The end result is a deliverable: a report written from your sources (or from a conversation), refined with AI as reviewable changes, kept with full version history, and exported to PDF.
- **Any document, not only papers.** Digital PDFs are read exactly from their text layer; scanned pages, tables and figures are handled too.

### Who it is for

People who must answer questions _from a body of documents_ and be able to show where each answer comes from: analysts, consultants, lawyers, researchers, auditors, students writing a thesis, teams doing due diligence.

---

## Contents

- [Why Paperly](#why-paperly)
- [Core ideas](#core-ideas)
- [Domain model](#domain-model)
- [1. Uploading a document](#1-uploading-a-document)
- [2. Ingestion: from PDF to blocks](#2-ingestion-from-pdf-to-blocks)
- [3. Indexing: chunks and embeddings](#3-indexing-chunks-and-embeddings)
- [4. Retrieval: hybrid search](#4-retrieval-hybrid-search)
- [5. Chat: cited answers with memory](#5-chat-cited-answers-with-memory)
- [6. Citations and highlights](#6-citations-and-highlights)
- [7. Reports: generate, revise, version, export](#7-reports-generate-revise-version-export)
- [8. Plans, credits and usage](#8-plans-credits-and-usage)
- [9. Access control](#9-access-control)
- [10. Storage layout and cleanup](#10-storage-layout-and-cleanup)
- [Background tasks](#background-tasks)
- [Stack](#stack)
- [Repository layout](#repository-layout)
- [Running locally](#running-locally)
- [Self-hosting](#self-hosting)

---

## Core ideas

| Idea                                     | What it means                                                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Blocks are the source of truth**       | Every document becomes a list of typed blocks (heading, paragraph, list item, table, figure). Markdown, chunks and citations are all derived from blocks.          |
| **AI only where it is needed**           | Pages with a usable text layer are read with pdf.js, deterministically and for free. A vision model reads only scanned or unreadable pages, and describes figures. |
| **Every answer is traceable**            | A chunk remembers the ids of the blocks it was built from; a citation `[n]` points to a chunk; the viewer highlights those blocks on the original PDF.             |
| **The workspace is the context**         | Search, chat and reports always run over all the documents of one workspace, never across workspaces.                                                              |
| **No file bytes through the web server** | The browser uploads to and downloads from S3 with presigned URLs. Heavy work runs in Trigger.dev tasks whose payloads carry only IDs.                              |
| **Pay per real cost**                    | Every AI call is recorded with its tokens and price; 1 credit = $0.001 of real provider cost.                                                                      |

---

## Domain model

```mermaid
erDiagram
    USER ||--o{ WORKSPACE_MEMBER : "is"
    WORKSPACE ||--o{ WORKSPACE_MEMBER : "has"
    USER ||--|| SUBSCRIPTION : "has"
    PLAN ||--o{ SUBSCRIPTION : "defines limits of"
    USER ||--o{ USAGE_EVENT : "is charged"
    MODEL_PRICE ||--o{ USAGE_EVENT : "priced by"
    AI_MODEL ||--o{ MODEL_PRICE : "has history"

    WORKSPACE ||--o{ DOCUMENT : "contains"
    DOCUMENT ||--o{ DOCUMENT_UNIT : "pages"
    DOCUMENT ||--o{ DOCUMENT_BLOCK : "blocks"
    DOCUMENT ||--o{ CHUNK : "chunks"

    WORKSPACE ||--o{ CONVERSATION : "contains"
    CONVERSATION ||--o{ MESSAGE : "has"
    MESSAGE ||--o{ MESSAGE_CITATION : "cites"
    CHUNK ||--o{ MESSAGE_CITATION : "cited by"

    WORKSPACE ||--o{ REPORT : "contains"
    CONVERSATION |o--o{ REPORT : "may originate"
    REPORT ||--o{ REPORT_VERSION : "history"
    REPORT ||--o{ REPORT_REVISION : "AI change requests"
```

- **Document**: an uploaded file. Status goes `uploading → processing → ready` (or `failed`). A _unit_ is a page today (slides or sections for future formats).
- **Document block**: one block of one page, with its position (`bbox`) on the page when it was read from the text layer.
- **Chunk**: consecutive blocks of one page, as Markdown, with an embedding (1536 dims) and a full-text vector.
- **Message citation**: which chunk an assistant message cited, and with which number.
- **Report version**: an immutable snapshot of the report plus the operations that produced it.

All ids are UUID v4 and all dates are `timestamptz` (UTC).

---

## 1. Uploading a document

The file goes from the browser straight to S3. The API only signs the upload, checks the plan, and later confirms that the object exists with the exact declared size.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant API as Next.js API
    participant S3
    participant T as Trigger.dev

    B->>API: POST /workspaces/:id/documents (name, type, size)
    API->>API: requireWorkspaceAccess(documents:write)
    API->>API: checkQuota(upload_document): file size, document count, credits
    API->>API: insert document (status = uploading)
    API-->>B: documentId + presigned PUT (type and exact size enforced by S3)
    B->>S3: PUT file
    B->>API: POST /documents/:id/confirm
    API->>S3: HEAD object (must exist with the signed size)
    API->>T: trigger ingest-document {documentId}<br/>idempotencyKey = ingest-documentId, concurrencyKey = userId
    API->>API: status = processing
    API-->>B: { status: processing }
    B->>API: GET /documents/:id/progress-token
    API-->>B: read-only token scoped to the run tag
    B-->>T: realtime subscription (stage: extracting → pages → indexing → ready)
```

- Confirming twice is harmless: a document that already left `uploading` returns its status.
- An upload not confirmed within **1 hour** is _abandoned_: it can no longer be confirmed, it stops counting toward the plan, and the hourly `expire-uploads` task deletes its row and any S3 leftovers.
- The SHA-256 of the file is computed on the server, inside the task, while streaming it from S3.

---

## 2. Ingestion: from PDF to blocks

`ingest-document` picks the extractor for the document's content type (one extractor per format; `@paperly/pdf` today) and reads the file **page by page**, so a large file is never held in memory.

```mermaid
flowchart TD
    A[ingest-document] --> H[Stream file from S3<br/>compute SHA-256]
    H --> E[Extractor reads page N with pdf.js]
    E --> C{Classify page}
    C -->|no text| S[scanned]
    C -->|one image covers the page| S
    C -->|too many invalid characters| S
    C -->|usable text layer| D[digital]

    D --> DB[Deterministic blocks<br/>headings by font size, bold/italic by font,<br/>links, lists, ruled tables, bbox]
    DB --> FIG{Has figures?}
    FIG -->|yes| UP1[Upload figure PNGs to tmp/] --> SAVE1[Store blocks] --> Q[Queue page for process-page]
    FIG -->|no| SAVE2[Store blocks]

    S --> R[Render page PNG to tmp/] --> Q

    Q --> P[process-page<br/>up to 10 in parallel]
    P --> V[Scanned: vision LLM reads the render<br/>into the same block types]
    P --> F[Figures: LLM writes a description]
    V --> RP[Replace page blocks]
    F --> RP
    RP --> TMP[Delete tmp/ renders and figures]
    SAVE2 --> TMP
    TMP --> IDX[index-document]
    IDX --> READY[status = ready]
```

Page classification (`analyzePage`), in this order:

1. No text at all → **scanned** (`no_text`).
2. A single image covers most of the page → **scanned** (`full_page_image`).
3. Too many replacement, private-use or control characters → **scanned** (`unreadable_text`).
4. Otherwise → **digital**.

Key properties:

- **Same output for both paths.** Digital and scanned pages produce the same `Block` types, so everything downstream ignores how a page was read. Only digital blocks carry a `bbox`.
- **Images go to the model by presigned URL**, never as bytes in a payload. Page renders and figure PNGs are temporary and deleted when processing ends (or fails).
- **Retries are safe.** S3 keys are deterministic, page blocks are replaced (not appended), child runs use idempotency keys such as `page-<documentId>-<n>`, and figures that already have a description are skipped. An out-of-memory crash is retried on a bigger machine.
- **Failure is explicit.** If any step fails for good, the document becomes `failed` and its temporary objects are deleted.
- Every vision and figure call is recorded as usage for the document's owner.

---

## 3. Indexing: chunks and embeddings

`index-document` turns blocks into retrieval chunks and embeds them.

```mermaid
flowchart LR
    B[Blocks of page N<br/>in reading order] --> M[Each block to Markdown]
    M --> P{Fits in the<br/>current chunk?}
    P -->|yes| ADD[Append block]
    P -->|no| NEW[Close chunk<br/>start next one with the<br/>last blocks that fit in 200 chars]
    M -->|block longer than 2000 chars| SL[Split into overlapping slices<br/>each keeps the block id]
    ADD --> CH[Chunk = markdown + page + blockIds]
    NEW --> CH
    SL --> CH
    CH --> EMB[text-embedding-3-small, 1536 dims]
    EMB --> PG[(chunks: pgvector HNSW<br/>+ tsvector)]
```

- A chunk is about **2,000 characters** (~500 tokens) with **200 characters** of overlap, and **never crosses a page**. This is what lets a citation point to one page.
- Each chunk stores `blockIds`, the link back from an answer to the exact source blocks.
- Chunks are upserted by position and leftovers deleted, so re-indexing is idempotent.

---

## 4. Retrieval: hybrid search

`searchWorkspace` is used by the chat, report generation and report revision. It always filters by `workspaceId`.

```mermaid
flowchart LR
    Q[Query] --> E[Embed query]
    Q --> TS[websearch_to_tsquery]
    E --> V[Vector candidates<br/>cosine distance, HNSW iterative scan]
    TS --> T[Full-text candidates<br/>ts_rank_cd]
    V --> RRF[Reciprocal Rank Fusion<br/>score = sum of 1 / 60 + rank]
    T --> RRF
    RRF --> K[Top K chunks, default 8, max 20]
    K --> C[Load citations: document name, page,<br/>blockIds, block bbox]
```

- Each retriever returns `4 × topK` candidates. RRF only compares positions, not raw scores, so semantic and keyword matches mix fairly: an exact term (a code, a name) is found even when its embedding is weak.
- HNSW iterative scans keep vector results complete despite the workspace filter (pgvector 0.8+).
- The cost of embedding the query is recorded as usage.

---

## 5. Chat: cited answers with memory

Answers are streamed with the AI SDK UI message protocol.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant API as Next.js API
    participant DB as Postgres
    participant LLM as Chat model

    B->>API: POST /conversations/:id/messages {content, model?}
    API->>API: requireWorkspaceAccess(chat:write)
    API->>API: checkQuota(ai_request): credits left?
    API->>DB: last 20 messages (with earlier tool calls)
    API->>DB: searchWorkspace(question, top 8)
    API->>DB: store user message
    API-->>B: stream part data-sources: numbered sources [1..8]
    API->>LLM: system = rules + numbered sources, history, question
    LLM-->>B: streamed answer with [n] citations
    opt user may write reports
        LLM->>API: createReport / reviseReport / listReports
        API-->>B: tool part with runId + token to follow the run
    end
    LLM->>API: end of stream
    API->>DB: store answer, parts, cited chunks [n] → message_citations
    API->>DB: record usage (chat)
```

What makes the answers trustworthy:

- **Grounding rules.** The model may only use facts from the numbered sources, must cite every statement as `[n]` or `[n, m]`, must say so when the sources do not answer, and replies in the language of the question.
- **Sources before text.** The `data-sources` part arrives before the answer, so the client can resolve every `[n]` as it streams.
- **Only real citations are kept.** After the stream, the `[n]` markers in the text are parsed; numbers that match no source are ignored; the rest are stored in `message_citations` in order of first appearance.
- **Memory.** The last 20 messages, including earlier tool calls and results, are sent with each question. Conversations and their citations are stored forever.
- **Nothing is lost on disconnect.** The model keeps generating if the client goes away, so the answer, its citations and its usage are always stored.
- **Reports from the chat.** Members allowed to write reports get three tools: list reports, create a report (optionally _from this conversation_), and revise one. They start background runs and the model only tells the user the work started; it never invents report content.

---

## 6. Citations and highlights

```mermaid
flowchart LR
    A["Answer text: ... grew 12% [2]"] --> MC[message_citations<br/>position 2 → chunk]
    MC --> CH[chunk.blockIds + page]
    CH --> HL[GET /documents/:id/highlight]
    HL --> D{Block has bbox?}
    D -->|digital page| BOX[Draw boxes on the original PDF<br/>rendered with pdf.js in the browser]
    D -->|scanned page| TXT[Jump to the page<br/>show the cited text]
```

The viewer always shows the **original PDF** (presigned GET), never a re-rendering of the blocks.

---

## 7. Reports: generate, revise, version, export

A report is a block document (headings, paragraphs, tables, charts, citations) with a **Git-like history**: every change is a new immutable version on top of the current one, and history is never rewritten.

```mermaid
stateDiagram-v2
    [*] --> generating: create report (title, optional conversation)
    generating --> ready: generate-report stores version 1 (ai_generate)
    generating --> failed: every attempt failed

    state ready {
        [*] --> current
        current --> current: user edit → new version (user_edit)
        current --> current: restore old version → new version
        current --> proposed: AI revision requested in the editor
        proposed --> current: accept → new version (ai_revise)
        proposed --> current: reject → nothing changes
        current --> current: AI revision from chat → committed directly (ai_revise)
    }
```

**Generation** (`generate-report`)

1. Retrieve up to 20 chunks for the report title.
2. If the report was asked from a chat, load the last 40 messages and the chunks they cited; those cited chunks become the **first sources**, then the retrieved ones.
3. A structured-output model writes the report as blocks, citing its sources.
4. Version 1 and the report's `currentVersionId` are saved in one transaction. A retry that finds version 1 does not generate (or charge) again.

**Revision** (`revise-report`)

- The model receives a context sized to the instruction: the outline, the selected blocks, the last 5 versions (log), and 8 sources retrieved with the instruction.
- It returns **block operations** (not a full rewrite), streamed live to the editor.
- From the **editor**, the operations wait for _accept_ or _reject_. From the **chat**, they are committed directly as a new version.
- A commit only applies if the base version is still current; otherwise it is a `conflict` and the client must reload.
- It runs once (no retries) so operations are never streamed or paid for twice.

**Export** (`export-report-version`)

- Renders the stored snapshot of a version to PDF (no AI call), including charts, and stores it at a deterministic key. A version already exported is not rendered again.

---

## 8. Plans, credits and usage

```mermaid
flowchart TD
    REQ[Request] --> Q{checkQuota}
    Q -->|create workspace| W["workspaces owned &lt; plan max"]
    Q -->|upload document| U["file size ≤ max<br/>documents in workspace &lt; max<br/>credits left &gt; 0"]
    Q -->|process document| P["pages ≤ max per document<br/>credits left &gt; 0"]
    Q -->|chat / report| C["credits left &gt; 0"]
    W & U & P & C -->|ok| RUN[Run the action / trigger the task]
    W & U & P & C -->|no| E[quota_exceeded + which limit]
    RUN --> AI[AI call]
    AI --> COST[computeCost: tokens × price in effect]
    COST --> UE[(usage_events<br/>tokens, micro-USD, credits, model_price_id)]
    UE -.->|sum in current period| Q
```

- **1 credit = $0.001** of real provider cost. Balances are the sum of `usage_events` in the current billing period.
- **Billing is a switch.** Plans, credits and quotas apply only with `BILLING_ENABLED=true` (the hosted platform). Without it, as when self-hosting, `checkQuota` allows everything and `/api/me` sends no plan or credits; usage is still recorded.
- **Free plan**: 1 workspace, 10 documents, 30 pages per document, 15 MB per file, 300 credits per month. A new plan is a new row in `plans`.
- **Credits only need to be left.** The cost of an AI call is known after it runs, so the last call of a period may go slightly over.
- **Prices have history.** A price change is an insert in `model_prices` (never an update); the price in effect is the latest one not after the call. Every usage event keeps the `model_price_id` it was charged with.
- **Periods renew daily** (`renew-billing-periods`); the renewal is idempotent and safe to run concurrently.
- What is charged: vision OCR, figure descriptions, embeddings (documents and queries), chat answers, report generation and revisions.

---

## 9. Access control

```mermaid
flowchart LR
    R[API route] --> S[Session from Better Auth<br/>userId never from the client]
    S --> A[requireWorkspaceAccess<br/>userId, workspaceId, permission]
    A -->|not a member, bad id,<br/>missing or deleting workspace| N[404 Not found]
    A -->|member without permission| F[403 Forbidden]
    A -->|ok: role, userId, workspaceId| L[Package logic<br/>every query filtered by workspaceId]
```

| Role     | Permissions                                             |
| -------- | ------------------------------------------------------- |
| `owner`  | Everything                                              |
| `admin`  | Everything except deleting the workspace                |
| `member` | Read, upload documents, chat, create and revise reports |
| `viewer` | Read only                                               |

Only `owner` is assigned today. A resource the user cannot access answers **404**, so its existence is never revealed. See [SECURITY.md](SECURITY.md).

---

## 10. Storage layout and cleanup

Keys are deterministic, so a retried task overwrites its own output instead of leaving duplicates:

```text
private/workspaces/{workspaceId}/
├── documents/{documentId}/
│   ├── <uploaded original>
│   └── tmp/                      temporary, deleted after processing
│       ├── pages/{page}.png      renders for the vision model
│       └── assets/{assetId}.png  figures for the description model
└── reports/{reportId}/versions/{versionId}.pdf
```

Deleting a document or workspace deletes its rows (cascades) and triggers `cleanup`, which removes everything under its prefix in S3.

---

## Background tasks

| Task                    | What it does                                       | Concurrency         | Retries                    |
| ----------------------- | -------------------------------------------------- | ------------------- | -------------------------- |
| `ingest-document`       | Extracts pages, fans out vision work, indexes      | 3 total, 1 per user | Yes; bigger machine on OOM |
| `process-page`          | Vision OCR of a scanned page, figure descriptions  | 10                  | Yes                        |
| `index-document`        | Chunks and embeddings                              | 3                   | Yes                        |
| `generate-report`       | Writes version 1 of a report                       | 2 (report queue)    | Yes, without paying twice  |
| `revise-report`         | Streams block operations for a change              | 2 (report queue)    | No (runs once)             |
| `export-report-version` | Renders a version to PDF                           | 2 (report queue)    | Yes                        |
| `cleanup`               | Deletes S3 objects of removed documents/workspaces | 2                   | Yes                        |
| `expire-uploads`        | Hourly: removes abandoned uploads                  | —                   | Safe to re-run             |
| `renew-billing-periods` | Daily: moves ended periods forward                 | —                   | Safe to re-run             |

Concurrency limits add up to 20, the production limit of the Trigger.dev Free plan. All limits live in `packages/trigger/src/limits.ts`.

---

## Stack

- **App**: Next.js (App Router, API routes, Server Components), React, Tailwind CSS, shadcn/ui.
- **Background work**: Trigger.dev (tasks, queues, realtime progress and streams).
- **Data**: Postgres on Neon with pgvector, Drizzle ORM.
- **Files**: AWS S3 with presigned PUT/GET.
- **Auth**: Better Auth (email, Google, two-factor).
- **AI**: Vercel AI SDK with Groq and OpenAI. Models and prices are stored in the database (`ai_models`, `model_prices`).
- **PDF**: pdf.js for reading; `@react-pdf/renderer` for report exports.
- **Email**: Resend.
- **Tooling**: Bun (runtime, workspaces, tests), TypeScript, Biome, Zod, Husky.

## Repository layout

```text
apps/web            Next.js app: pages and thin API routes (validate, authorize, delegate)
packages/
  api               Response envelope and route helper
  auth              Better Auth setup, sessions, workspace authorization
  workspaces        Workspace lifecycle
  documents         Uploads, library, progress tokens, citation highlights
  blocks            Block model, extractor contract, Markdown
  pdf               PDF extractor (pdf.js): classification, blocks, tables, renders
  ocr               Vision OCR of pages and figure descriptions
  rag               Chunking, embeddings, hybrid search
  chat              Conversations and streamed cited answers
  reports           Reports, versions and revisions (API side)
  report            Report generation, revision and PDF rendering (task side)
  report-blocks     Report block types (chart, table, citation)
  ai                Model catalog, providers, cost
  billing           Plans, quotas, usage, period renewal
  storage           S3 client and deterministic keys
  database          Drizzle schema and migrations
  mailing           Transactional email
  trigger           Trigger.dev tasks and their contracts
  ui                Shared UI components
```

`apps/web` never imports `@paperly/pdf`, `@paperly/ocr` or `@paperly/report`: it triggers tasks through `@paperly/trigger/contracts`, which holds only IDs and payload schemas.

## Running locally

Requirements: Bun, a Neon (Postgres + pgvector) database, an S3 bucket with CORS for the app origin, a Trigger.dev project, an Upstash Redis database (rate limiting), and Groq and OpenAI API keys.

```bash
bun install
cp .env.example .env        # fill in the values; TRIGGER_PROJECT_REF is your Trigger.dev project
bun run db:migrate
bun run dev:web             # http://localhost:3000
bunx trigger.dev@latest dev # run the tasks locally, in another terminal
```

Useful commands (also available through `make help`):

| Command               | What it does                                     |
| --------------------- | ------------------------------------------------ |
| `bun run test`        | Run the tests (`bun test`, fully local)          |
| `bun run typecheck`   | Type-check every package                         |
| `bun run lint`        | Lint and check formatting                        |
| `bun run check`       | Lint, format and organize imports (writes fixes) |
| `bun run db:generate` | Generate a migration from the schema             |
| `bun run db:studio`   | Open Drizzle Studio                              |

## Self-hosting

Paperly is free to self-host for noncommercial use ([LICENSE](LICENSE)). You run the web app with Docker from a clone or fork of this repository; the database, the storage and the background tasks are managed services you own. No image is published: the script builds it on your machine.

### What you need

| Service                                                                                      | What for                                    | Notes                                                                                                                               |
| -------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Docker](https://docs.docker.com/get-docker/) with Compose v2, and Git                       | Builds and runs the web app                 |                                                                                                                                     |
| PostgreSQL with pgvector (e.g. [Neon](https://neon.com) or [Supabase](https://supabase.com)) | Data, chunks and embeddings                 | Must be reachable from the internet: the Trigger.dev tasks connect to it. Needs a pooled and a direct (unpooled) connection string. |
| An [AWS S3](https://aws.amazon.com/s3/) bucket and an IAM user's access key                  | Original files, page renders, exported PDFs | Must be reachable from the internet: the tasks and OpenAI read it through presigned URLs. Needs the CORS below.                     |
| A [Trigger.dev Cloud](https://trigger.dev) project of your own                               | Ingestion, indexing, reports                | Self-hosting Trigger.dev itself is not supported.                                                                                   |
| [Resend](https://resend.com)                                                                 | Sign-in and sign-up codes                   | A sender on a verified domain.                                                                                                      |
| [Upstash Redis](https://upstash.com)                                                         | Rate limiting                               | REST URL and token.                                                                                                                 |
| [OpenAI](https://platform.openai.com) and [Groq](https://console.groq.com) API keys          | Vision, embeddings, reports, chat           |                                                                                                                                     |
| Google OAuth client                                                                          | Google sign-in                              | Optional.                                                                                                                           |

Leave `BILLING_ENABLED` empty: a self-hosted instance has no plans, credits or quotas.

### 1. Configure

```bash
git clone https://github.com/SebastianUrdaneguiBisalaya/paperly.git
cd paperly
cp .env.example .env   # fill in every value; each one is explained in the file
```

**S3 CORS.** In the bucket's _Permissions → Cross-origin resource sharing (CORS)_, allow your app's URL (`BETTER_AUTH_URL`):

```json
[
	{
		"AllowedOrigins": ["https://paperly.example.com"],
		"AllowedMethods": ["GET", "PUT", "HEAD"],
		"AllowedHeaders": ["*"],
		"ExposeHeaders": ["ETag", "Content-Length", "Content-Range", "Accept-Ranges"],
		"MaxAgeSeconds": 3600
	}
]
```

Avatars are stored under `public/`: give that prefix public read access with a bucket policy (or set `STORAGE_PUBLIC_READ_ACL=true` if the bucket uses ACLs).

**Trigger.dev.** Use your own project, never someone else's:

1. Create a project at [cloud.trigger.dev](https://cloud.trigger.dev).
2. Copy its ref (`proj_...`, on the project's settings page) to `TRIGGER_PROJECT_REF`.
3. Copy the **Production** secret key (`tr_prod_...`, on the API keys page) to `TRIGGER_SECRET_KEY`. The app uses it to start tasks, and the script uses it to deploy them.
4. In the project's **Production → Environment Variables**, add the variables the tasks read, with the same values as in `.env`: `DATABASE_URL`, `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `STORAGE_PUBLIC_BASE_URL` and `STORAGE_PUBLIC_READ_ACL` (if you set them), `OPENAI_API_KEY` and `GROQ_API_KEY`.

### 2. Install and start

```bash
scripts/paperly.sh check         # Docker is there and .env is complete
scripts/paperly.sh migrate       # creates the tables (and enables pgvector)
scripts/paperly.sh deploy-tasks  # deploys the background tasks to your Trigger.dev project
scripts/paperly.sh up            # builds and starts Paperly on http://localhost:3000
```

In production, put a reverse proxy with HTTPS (e.g. Caddy or Nginx) in front of port 3000, and set `BETTER_AUTH_URL` to its public URL.

### Commands

| Command                           | What it does                                                    |
| --------------------------------- | --------------------------------------------------------------- |
| `scripts/paperly.sh check`        | Checks Docker and that every required variable in `.env` is set |
| `scripts/paperly.sh migrate`      | Applies the database migrations                                 |
| `scripts/paperly.sh deploy-tasks` | Deploys the tasks to your Trigger.dev project (Production)      |
| `scripts/paperly.sh up`           | Builds the image and starts the app in the background           |
| `scripts/paperly.sh down`         | Stops the app                                                   |
| `scripts/paperly.sh logs`         | Follows the app's logs                                          |
| `scripts/paperly.sh update`       | Pulls the latest code, migrates, deploys the tasks and restarts |

`.env` is never copied into the image: `next build` reads it as a Docker build secret, and the container receives it as environment variables at runtime. After changing `.env`, run `scripts/paperly.sh up` again.

## Contributing and security

- [CONTRIBUTING.md](CONTRIBUTING.md): workflow, architecture rules and code rules.
- [SECURITY.md](SECURITY.md): how to report a vulnerability and the security model.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[PolyForm Noncommercial License 1.0.0](LICENSE): free to use, change and self-host for noncommercial purposes. Any commercial use needs a separate license from the copyright holder. Copyright (c) 2026 Sebastian Marat Urdanegui Bisalaya.
