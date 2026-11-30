CREATE TYPE "waitlist_entry_status" AS ENUM('waiting', 'cancelled');
--> statement-breakpoint
CREATE TABLE "waitlist_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"client_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"preferred_date" date NOT NULL,
	"status" "waitlist_entry_status" DEFAULT 'waiting'::"waitlist_entry_status" NOT NULL,
	"last_notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_entries_client_business_service_date_unique" UNIQUE("client_id","business_id","service_id","preferred_date")
);
--> statement-breakpoint
CREATE INDEX "waitlist_entries_business_status_created_idx" ON "waitlist_entries" ("business_id","status","created_at");--> statement-breakpoint
CREATE INDEX "waitlist_entries_client_status_idx" ON "waitlist_entries" ("client_id","status");--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_client_id_users_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_service_business_fk" FOREIGN KEY ("service_id","business_id") REFERENCES "services"("id","business_id") ON DELETE CASCADE;
