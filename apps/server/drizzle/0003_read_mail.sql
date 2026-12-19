CREATE TABLE "read_mail" (
	"player_id" text NOT NULL,
	"id" text NOT NULL,
	"kind" text NOT NULL,
	"entry" jsonb NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"read_at" timestamp with time zone NOT NULL,
	CONSTRAINT "read_mail_player_id_id_pk" PRIMARY KEY("player_id","id")
);
--> statement-breakpoint
ALTER TABLE "read_mail" ADD CONSTRAINT "read_mail_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "read_mail_page" ON "read_mail" USING btree ("player_id","read_at" DESC NULLS LAST,"id" DESC NULLS LAST);