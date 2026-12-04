-- Custom SQL migration file, put your code below! --
CREATE OR REPLACE FUNCTION enforce_appointment_status_transition()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status = 'pending' AND NEW.status IN ('confirmed', 'cancelled'))
    OR (
      OLD.status = 'confirmed'
      AND NEW.status IN ('cancelled', 'completed', 'no_show')
    )
  ) THEN
    RAISE EXCEPTION 'Invalid appointment status transition.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'appointments_status_transition';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER appointments_status_transition_guard
BEFORE UPDATE OF status ON appointments
FOR EACH ROW
EXECUTE FUNCTION enforce_appointment_status_transition();
