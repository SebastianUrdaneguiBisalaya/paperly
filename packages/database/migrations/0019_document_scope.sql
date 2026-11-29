ALTER TABLE "messages" ADD COLUMN "document_ids" uuid[];--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "document_ids" uuid[];--> statement-breakpoint
-- Existing reports were written from the whole workspace: they keep every document it has.
UPDATE "reports" SET "document_ids" = COALESCE((SELECT array_agg("documents"."id" ORDER BY "documents"."created_at") FROM "documents" WHERE "documents"."workspace_id" = "reports"."workspace_id"), '{}');--> statement-breakpoint
ALTER TABLE "reports" ALTER COLUMN "document_ids" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "report_revisions" ADD COLUMN "document_ids" uuid[];--> statement-breakpoint
UPDATE "report_revisions" SET "document_ids" = "reports"."document_ids" FROM "reports" WHERE "reports"."id" = "report_revisions"."report_id";--> statement-breakpoint
ALTER TABLE "report_revisions" ALTER COLUMN "document_ids" SET NOT NULL;
