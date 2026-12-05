-- Custom SQL migration file, put your code below! --
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agendacr_runtime') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO agendacr_runtime';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO agendacr_runtime';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO agendacr_runtime';
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO agendacr_runtime';
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO agendacr_runtime';
  ELSE
    RAISE NOTICE 'Role agendacr_runtime is absent; skipped application grants.';
  END IF;
END
$$;
