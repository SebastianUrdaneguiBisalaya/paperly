CREATE TYPE "public"."ai_capability" AS ENUM('chat', 'vision', 'embedding', 'structured_output');--> statement-breakpoint
CREATE TABLE "ai_models" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" "ai_provider" NOT NULL,
	"capabilities" "ai_capability"[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "model_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model_id" text NOT NULL,
	"input_usd_per_1m" numeric(12, 6) NOT NULL,
	"cached_input_usd_per_1m" numeric(12, 6) NOT NULL,
	"output_usd_per_1m" numeric(12, 6) NOT NULL,
	"long_context_threshold_tokens" integer,
	"long_context_input_usd_per_1m" numeric(12, 6),
	"long_context_cached_input_usd_per_1m" numeric(12, 6),
	"long_context_output_usd_per_1m" numeric(12, 6),
	"effective_from" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_prices_model_effective_key" UNIQUE("model_id","effective_from"),
	CONSTRAINT "model_prices_long_context_check" CHECK (("model_prices"."long_context_threshold_tokens" IS NULL) = ("model_prices"."long_context_input_usd_per_1m" IS NULL) AND ("model_prices"."long_context_threshold_tokens" IS NULL) = ("model_prices"."long_context_cached_input_usd_per_1m" IS NULL) AND ("model_prices"."long_context_threshold_tokens" IS NULL) = ("model_prices"."long_context_output_usd_per_1m" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "usage_events" ADD COLUMN "model_price_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "model_prices" ADD CONSTRAINT "model_prices_model_id_ai_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."ai_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "model_prices_model_effective_idx" ON "model_prices" USING btree ("model_id","effective_from" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_model_ai_models_id_fk" FOREIGN KEY ("model") REFERENCES "public"."ai_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_model_price_id_model_prices_id_fk" FOREIGN KEY ("model_price_id") REFERENCES "public"."model_prices"("id") ON DELETE restrict ON UPDATE no action;