ALTER TABLE "sessions" ADD COLUMN "intention" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "drill" text;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "shot_type" text;