DROP INDEX "reports_workspace_id_idx";--> statement-breakpoint
CREATE INDEX "reports_workspace_id_idx" ON "reports" USING btree ("workspace_id","created_at","id");