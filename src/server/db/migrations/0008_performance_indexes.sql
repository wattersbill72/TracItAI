CREATE INDEX IF NOT EXISTS "idx_clarification_user_resolved" ON "clarification_queue" USING btree ("user_id","resolved_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_clips_user_session" ON "clips" USING btree ("user_id","session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_sessions_user_date" ON "sessions" USING btree ("user_id","session_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_shot_clips_shot_id" ON "shot_clips" USING btree ("shot_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_shot_clips_clip_id" ON "shot_clips" USING btree ("clip_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_shots_session_hole" ON "shots" USING btree ("session_id","hole_number");