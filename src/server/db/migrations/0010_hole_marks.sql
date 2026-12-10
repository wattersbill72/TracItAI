CREATE TYPE "public"."hole_mark_kind" AS ENUM('tee', 'green');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hole_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"hole_number" integer NOT NULL,
	"kind" "hole_mark_kind" NOT NULL,
	"tee_name" text DEFAULT '' NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"accuracy_m" double precision NOT NULL,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_hole_marks_spot" UNIQUE("user_id","course_id","hole_number","kind","tee_name")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "hole_marks" ADD CONSTRAINT "hole_marks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "hole_marks" ADD CONSTRAINT "hole_marks_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_hole_marks_course" ON "hole_marks" USING btree ("course_id");