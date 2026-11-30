CREATE TYPE "promotion_discount_type" AS ENUM('percentage', 'fixed');--> statement-breakpoint
CREATE TABLE "promotions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"code" text NOT NULL,
	"discount_type" "promotion_discount_type" NOT NULL,
	"discount_value" integer NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promotions_id_business_id_unique" UNIQUE("id","business_id"),
	CONSTRAINT "promotions_business_code_unique" UNIQUE("business_id","code"),
	CONSTRAINT "promotions_code_format_check" CHECK ("code" = upper("code") and "code" ~ '^[A-Z0-9-]{3,32}$'),
	CONSTRAINT "promotions_discount_value_check" CHECK (("discount_type" = 'percentage' and "discount_value" between 1 and 100) or ("discount_type" = 'fixed' and "discount_value" between 1 and 10000000)),
	CONSTRAINT "promotions_date_range_check" CHECK ("starts_on" is null or "ends_on" is null or "starts_on" <= "ends_on")
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "price_crc" integer;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "discount_crc" integer;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "total_price_crc" integer;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "promotion_id" uuid;--> statement-breakpoint
CREATE INDEX "promotions_business_active_idx" ON "promotions" ("business_id","active");--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_promotion_business_fk" FOREIGN KEY ("promotion_id","business_id") REFERENCES "promotions"("id","business_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_price_snapshot_check" CHECK ((
        "price_crc" is null and "discount_crc" is null and "total_price_crc" is null
      ) or (
        "price_crc" is not null and "discount_crc" is not null and "total_price_crc" is not null
        and "price_crc" >= 0 and "discount_crc" between 0 and "price_crc"
        and "total_price_crc" = "price_crc" - "discount_crc"
      ));