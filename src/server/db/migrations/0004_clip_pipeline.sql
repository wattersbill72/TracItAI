ALTER TABLE "clips" ADD COLUMN "gpmf_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "transcript_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "metadata_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "transcript_words" jsonb;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "gyro_orientation" jsonb;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "hole_number" integer;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "clip_id" uuid;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "confidence" numeric(4, 3);--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "conditions" jsonb;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "swing_thoughts" text;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "user_confirmed" boolean;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "shots" ADD CONSTRAINT "shots_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
