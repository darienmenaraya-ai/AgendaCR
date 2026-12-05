ALTER TABLE "businesses" ADD COLUMN "maximum_booking_advance_days" smallint DEFAULT 180 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_maximum_booking_advance_range" CHECK ("maximum_booking_advance_days" between 1 and 180);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_client_active_appointment_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  active_appointment_count integer;
BEGIN
  IF NEW.status NOT IN ('pending', 'confirmed') OR NEW.starts_at <= statement_timestamp() THEN
    RETURN NEW;
  END IF;

  -- Serialize all active future bookings for this client, including bookings
  -- submitted simultaneously through different app instances.
  PERFORM 1 FROM users WHERE id = NEW.client_id FOR UPDATE;

  IF TG_OP = 'UPDATE' THEN
    SELECT count(*) INTO active_appointment_count
    FROM appointments
    WHERE client_id = NEW.client_id
      AND status IN ('pending', 'confirmed')
      AND starts_at > statement_timestamp()
      AND id <> NEW.id;
  ELSE
    SELECT count(*) INTO active_appointment_count
    FROM appointments
    WHERE client_id = NEW.client_id
      AND status IN ('pending', 'confirmed')
      AND starts_at > statement_timestamp();
  END IF;

  IF active_appointment_count >= 20 THEN
    RAISE EXCEPTION 'Client has reached the active future appointment limit'
      USING ERRCODE = '23514', CONSTRAINT = 'appointments_client_active_limit';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER appointments_enforce_client_active_limit
BEFORE INSERT OR UPDATE OF client_id, starts_at, status ON appointments
FOR EACH ROW EXECUTE FUNCTION enforce_client_active_appointment_limit();
