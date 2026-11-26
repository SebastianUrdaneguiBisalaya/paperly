CREATE TYPE "public"."profile_locale" AS ENUM('en', 'es');--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN "locale" "profile_locale" DEFAULT 'en' NOT NULL;