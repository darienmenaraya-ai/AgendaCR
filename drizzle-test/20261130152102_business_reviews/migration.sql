-- Custom SQL migration file, put your code below! --
CREATE TABLE "business_reviews" (
	"appointment_id" uuid PRIMARY KEY,
	"rating" smallint NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "business_reviews_rating_range" CHECK ("rating" between 1 and 5),
	CONSTRAINT "business_reviews_comment_length" CHECK ("comment" is null or length(btrim("comment")) between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "business_reviews" ADD CONSTRAINT "business_reviews_appointment_id_appointments_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE;
