# @paperly/storage

Typed Amazon S3 service validated with Zod. See `src/index.ts` for the API.

## Key layout

| Object                   | Key                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Uploaded original        | `private/workspaces/{workspaceId}/documents/{documentId}/source.pdf`               |
| Page render (temporary)  | `private/workspaces/{workspaceId}/documents/{documentId}/tmp/pages/{page}.png`     |
| Figure image (temporary) | `private/workspaces/{workspaceId}/documents/{documentId}/tmp/assets/{assetId}.png` |
| Exported report          | `private/workspaces/{workspaceId}/reports/{reportId}.pdf`                          |

Keys are deterministic, so a retried task overwrites its previous output.
Temporary objects exist only so a vision LLM can read them through a
presigned URL; delete them with `deleteByPrefix(documentTmpPrefix(...))`
when processing ends.

## Bucket CORS

The browser uploads with a presigned PUT and the PDF viewer loads the
original through a presigned GET with `fetch` (pdf.js uses range requests),
so the bucket needs this CORS configuration (S3 console → Bucket →
Permissions → CORS):

```json
[
	{
		"AllowedOrigins": ["https://app.example.com", "http://localhost:3000"],
		"AllowedMethods": ["GET", "HEAD", "PUT"],
		"AllowedHeaders": ["*"],
		"ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges", "ETag"],
		"MaxAgeSeconds": 3600
	}
]
```

- `AllowedOrigins`: replace with the real app origins; never use `*`.
- `GET`/`HEAD` with `Range` and the exposed `Content-Range`/`Accept-Ranges`
  headers let pdf.js stream large PDFs page by page.
- `PUT` is the presigned upload; its `Content-Type` header is signed, so it
  must be allowed (`AllowedHeaders`).
