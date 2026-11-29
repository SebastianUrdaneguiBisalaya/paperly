# @paperly/storage

Typed Amazon S3 service validated with Zod. See `src/index.ts` for the API.

## Key layout

| Object                   | Key                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Uploaded original        | `private/workspaces/{workspaceId}/documents/{documentId}/source.pdf`               |
| Page render (temporary)  | `private/workspaces/{workspaceId}/documents/{documentId}/tmp/pages/{page}.png`     |
| Figure image (temporary) | `private/workspaces/{workspaceId}/documents/{documentId}/tmp/assets/{assetId}.png` |
| Exported report          | `private/workspaces/{workspaceId}/reports/{reportId}.pdf`                          |
| Selected image (viewer)  | `private/selections/{workspaceId}/{documentId}/{uuid}.png`                         |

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

## Bucket lifecycle

Images selected in the document viewer (a figure or an area of a page, asked
about in the chat) are uploaded as soon as they are selected, so some are
never sent. They are only read while their question is answered; the chat
history keeps the selection's chip and description, not the image. They all
live under `private/selections/`, so one lifecycle rule expires them (S3
console → Bucket → Management → Lifecycle rules → Create rule, or
`aws s3api put-bucket-lifecycle-configuration`):

```json
{
	"Rules": [
		{
			"ID": "expire-selected-images",
			"Status": "Enabled",
			"Filter": { "Prefix": "private/selections/" },
			"Expiration": { "Days": 7 }
		}
	]
}
```

- `put-bucket-lifecycle-configuration` replaces every rule of the bucket:
  merge this rule with the existing ones before applying it.
- Deleting a conversation, a document or a workspace also deletes its
  selected images right away; the rule covers the ones never sent.
