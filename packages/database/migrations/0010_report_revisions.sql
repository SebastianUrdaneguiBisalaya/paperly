CREATE TYPE "public"."report_revision_source" AS ENUM('editor', 'chat');--> statement-breakpoint
CREATE TYPE "public"."report_revision_status" AS ENUM('generating', 'ready', 'applied', 'rejected', 'failed');--> statement-breakpoint
CREATE TABLE "report_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"base_version_id" uuid NOT NULL,
	"instruction" text NOT NULL,
	"selection" text[] NOT NULL,
	"source" "report_revision_source" NOT NULL,
	"status" "report_revision_status" DEFAULT 'generating' NOT NULL,
	"operations" jsonb,
	"version_id" uuid,
	"error" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_base_version_id_report_versions_id_fk" FOREIGN KEY ("base_version_id") REFERENCES "public"."report_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_version_id_report_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."report_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_revisions" ADD CONSTRAINT "report_revisions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "report_revisions_report_id_idx" ON "report_revisions" USING btree ("report_id","created_at");