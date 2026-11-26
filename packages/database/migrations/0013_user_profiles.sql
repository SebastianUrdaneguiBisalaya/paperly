CREATE TYPE "public"."profile_answer_language" AS ENUM('es', 'en', 'document');--> statement-breakpoint
CREATE TYPE "public"."profile_document_type" AS ENUM('papers', 'books', 'legal', 'reports', 'notes');--> statement-breakpoint
CREATE TYPE "public"."profile_field" AS ENUM('law', 'health', 'engineering', 'business', 'social_sciences', 'humanities', 'other');--> statement-breakpoint
CREATE TYPE "public"."profile_referral_source" AS ENUM('search_engine', 'social_media', 'friend_or_colleague', 'university_or_work', 'other');--> statement-breakpoint
CREATE TYPE "public"."profile_use_case" AS ENUM('study', 'academic_research', 'professional', 'personal');--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"use_case" "profile_use_case" NOT NULL,
	"field" "profile_field" NOT NULL,
	"answer_language" "profile_answer_language" NOT NULL,
	"document_types" "profile_document_type"[] DEFAULT '{}' NOT NULL,
	"country" text NOT NULL,
	"referral_source" "profile_referral_source",
	"onboarding_completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;