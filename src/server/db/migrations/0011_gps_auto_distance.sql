ALTER TABLE "clips" ADD COLUMN "gps_lat" double precision;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "gps_lon" double precision;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "gps_dop" double precision;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "gps_fix" integer;--> statement-breakpoint
ALTER TABLE "shots" ADD COLUMN "distance_source" text;