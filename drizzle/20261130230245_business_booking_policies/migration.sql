ALTER TABLE "businesses" ADD COLUMN "minimum_booking_notice_minutes" smallint DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "cancellation_window_hours" smallint DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_minimum_booking_notice_range" CHECK ("minimum_booking_notice_minutes" between 0 and 10080);--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_cancellation_window_range" CHECK ("cancellation_window_hours" between 0 and 720);