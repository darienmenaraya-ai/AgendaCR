CREATE TABLE "business_client_notes" (
	"business_id" uuid,
	"client_id" uuid,
	"note" text NOT NULL,
	"updated_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "business_client_notes_pk" PRIMARY KEY("business_id","client_id"),
	CONSTRAINT "business_client_notes_note_length" CHECK (length(btrim("note")) between 1 and 1000)
);
--> statement-breakpoint
CREATE INDEX "business_client_notes_client_idx" ON "business_client_notes" ("client_id");--> statement-breakpoint
ALTER TABLE "business_client_notes" ADD CONSTRAINT "business_client_notes_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "business_client_notes" ADD CONSTRAINT "business_client_notes_client_id_users_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "business_client_notes" ADD CONSTRAINT "business_client_notes_updated_by_users_id_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT;
