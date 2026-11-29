ALTER TABLE "messages" ADD COLUMN "selections" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "messages" SET "selections" = jsonb_build_array("selection") WHERE "selection" IS NOT NULL;
