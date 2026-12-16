ALTER TABLE "friendships" ADD COLUMN "requester_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "friendships" ADD COLUMN "status" text NOT NULL;--> statement-breakpoint
ALTER TABLE "friendships" ADD COLUMN "accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_requester_in_pair" CHECK ("friendships"."requester_id" IN ("friendships"."player_a", "friendships"."player_b"));--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_status" CHECK ("friendships"."status" IN ('pending', 'accepted'));