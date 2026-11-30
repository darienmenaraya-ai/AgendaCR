CREATE TABLE "business_favorites" (
	"user_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "business_favorites_pk" PRIMARY KEY("user_id", "business_id")
);
--> statement-breakpoint
CREATE INDEX "business_favorites_business_id_idx" ON "business_favorites" ("business_id");--> statement-breakpoint
ALTER TABLE "business_favorites" ADD CONSTRAINT "business_favorites_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "business_favorites" ADD CONSTRAINT "business_favorites_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
