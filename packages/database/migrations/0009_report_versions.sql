CREATE TYPE "public"."report_version_origin" AS ENUM('ai_generate', 'ai_revise', 'user_edit', 'restore');--> statement-breakpoint
CREATE TABLE "report_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"parent_version_id" uuid,
	"content" jsonb NOT NULL,
	"operations" jsonb NOT NULL,
	"origin" "report_version_origin" NOT NULL,
	"message" text,
	"created_by" uuid NOT NULL,
	"storage_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_versions_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "report_versions_report_version_key" UNIQUE("report_id","version")
);
--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "current_version_id" uuid;--> statement-breakpoint
ALTER TABLE "report_versions" ADD CONSTRAINT "report_versions_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_versions" ADD CONSTRAINT "report_versions_parent_version_id_report_versions_id_fk" FOREIGN KEY ("parent_version_id") REFERENCES "public"."report_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_versions" ADD CONSTRAINT "report_versions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_current_version_id_report_versions_id_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."report_versions"("id") ON DELETE set null ON UPDATE no action;