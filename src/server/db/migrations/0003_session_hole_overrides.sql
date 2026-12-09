CREATE TYPE "public"."hole_override_type" AS ENUM('tee_under_repair', 'temporary_green', 'pin_not_in_normal_position', 'hole_closed', 'custom_note');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "session_hole_overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"hole_number" integer NOT NULL,
	"override_type" "hole_override_type" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_session_hole_overrides_session_hole" UNIQUE("session_id","hole_number")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "session_hole_overrides" ADD CONSTRAINT "session_hole_overrides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "session_hole_overrides" ADD CONSTRAINT "session_hole_overrides_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
