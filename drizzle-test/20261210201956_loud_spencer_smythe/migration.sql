ALTER TABLE "businesses" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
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

  PERFORM 1 FROM users WHERE id = NEW.client_id FOR UPDATE;

  IF EXISTS (SELECT 1 FROM users WHERE id = NEW.client_id AND deleted_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Deleted clients cannot create or reschedule appointments'
      USING ERRCODE = '23514', CONSTRAINT = 'appointments_deleted_client';
  END IF;

  PERFORM 1 FROM businesses WHERE id = NEW.business_id AND archived_at IS NULL FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Archived businesses cannot accept appointments'
      USING ERRCODE = '23514', CONSTRAINT = 'appointments_archived_business';
  END IF;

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
CREATE OR REPLACE FUNCTION prevent_deleted_business_owner()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = NEW.owner_id FOR UPDATE;

  IF NOT FOUND OR EXISTS (
    SELECT 1 FROM users WHERE id = NEW.owner_id AND deleted_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Deleted accounts cannot own businesses'
      USING ERRCODE = '23514', CONSTRAINT = 'businesses_active_owner';
  END IF;

  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER businesses_active_owner
BEFORE INSERT OR UPDATE OF owner_id ON businesses
FOR EACH ROW
EXECUTE FUNCTION prevent_deleted_business_owner();
