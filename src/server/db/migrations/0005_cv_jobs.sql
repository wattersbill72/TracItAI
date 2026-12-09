ALTER TABLE "shot_clips" ADD COLUMN "cv_job_id" text;--> statement-breakpoint
ALTER TABLE "shot_clips" ADD COLUMN "cv_error" text;--> statement-breakpoint
ALTER TABLE "shot_clips" ADD COLUMN "cv_completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "notes" text;