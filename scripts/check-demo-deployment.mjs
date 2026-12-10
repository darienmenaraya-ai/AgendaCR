import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { sameNeonEndpoint } from "./neon-endpoint.mjs";

config({ path: ".env.local" });

function requiredUrl(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta ${name} en .env.local.`);
  }

  try {
    return new URL(value);
  } catch {
    throw new Error(`${name} no contiene una URL válida.`);
  }
}

function check(label, condition, failure) {
  if (condition) {
    console.log(`OK  ${label}`);
    return true;
  }

  console.error(`ERROR  ${failure}`);
  return false;
}

const runtimeUrl = requiredUrl("DATABASE_DEMO_RUNTIME_URL");
const demoMigrationUrl = process.env.DATABASE_DEMO_URL;
if (!demoMigrationUrl) {
  throw new Error("Falta DATABASE_DEMO_URL en .env.local.");
}

const protectedUrls = [
  ["DATABASE_URL", process.env.DATABASE_URL],
  ["DATABASE_TEST_URL", process.env.DATABASE_TEST_URL],
].filter((entry) => entry[1]);

const checks = [
  check(
    "el rol de runtime es agendacr_runtime",
    decodeURIComponent(runtimeUrl.username) === "agendacr_runtime",
    "DATABASE_DEMO_RUNTIME_URL debe usar agendacr_runtime.",
  ),
  check(
    "la conexión de runtime usa el pool de Neon",
    runtimeUrl.hostname.includes("-pooler."),
    "DATABASE_DEMO_RUNTIME_URL debe usar el pooler de Neon.",
  ),
  check(
    "la conexión de runtime exige TLS",
    ["require", "verify-full"].includes(
      runtimeUrl.searchParams.get("sslmode") ?? "",
    ),
    "DATABASE_DEMO_RUNTIME_URL debe usar sslmode=require o verify-full.",
  ),
  check(
    "runtime y migraciones apuntan a la misma rama demo",
    sameNeonEndpoint(runtimeUrl.toString(), demoMigrationUrl),
    "DATABASE_DEMO_RUNTIME_URL debe pertenecer a DATABASE_DEMO_URL.",
  ),
];

for (const [name, value] of protectedUrls) {
  checks.push(
    check(
      `${name} está separado de la base demo`,
      !sameNeonEndpoint(runtimeUrl.toString(), value),
      `La URL demo comparte endpoint con ${name}.`,
    ),
  );
}

if (checks.includes(false)) {
  process.exitCode = 1;
} else {
  try {
    const sql = neon(runtimeUrl.toString());
    const [role] = await sql`
      select
        current_user as role_name,
        coalesce(r.rolsuper, true) as is_superuser,
        coalesce(r.rolcreatedb, true) as can_create_database,
        coalesce(r.rolcreaterole, true) as can_create_role,
        has_schema_privilege(current_user, 'public', 'CREATE') as can_create_public_objects,
        has_table_privilege(current_user, 'public.businesses', 'SELECT') as can_read_businesses,
        has_table_privilege(current_user, 'public.businesses', 'INSERT') as can_create_businesses,
        has_table_privilege(current_user, 'public.businesses', 'UPDATE') as can_update_businesses,
        has_table_privilege(current_user, 'public.businesses', 'DELETE') as can_delete_businesses
      from pg_roles r
      where r.rolname = current_user
    `;

    const roleIsLimited =
      role?.role_name === "agendacr_runtime" &&
      role.is_superuser === false &&
      role.can_create_database === false &&
      role.can_create_role === false &&
      role.can_create_public_objects === false &&
      role.can_read_businesses === true &&
      role.can_create_businesses === true &&
      role.can_update_businesses === true &&
      role.can_delete_businesses === true;

    const data = await sql`
      with demo_businesses as (
        select id
        from businesses
        where slug like 'agendacr-demo-%'
          and archived_at is null
      ),
      review_counts as (
        select b.id, count(r.appointment_id)::int as review_count
        from demo_businesses b
        inner join appointments a on a.business_id = b.id
        left join business_reviews r on r.appointment_id = a.id
        group by b.id
      )
      select
        (select count(*)::int from demo_businesses) as business_count,
        (select count(*)::int from services s inner join demo_businesses b on b.id = s.business_id where s.active = true) as active_service_count,
        (select count(*)::int from staff s inner join demo_businesses b on b.id = s.business_id where s.active = true) as active_staff_count,
        (select count(*)::int from businesses b where b.slug like 'agendacr-demo-%' and b.archived_at is null and not exists (select 1 from services s where s.business_id = b.id and s.active = true)) as businesses_without_services,
        (select count(*)::int from review_counts where review_count > 8) as businesses_over_review_limit,
        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'deleted_at') as has_account_deletion_column,
        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'businesses' and column_name = 'archived_at') as has_business_archive_column,
        exists (select 1 from pg_constraint where conrelid = to_regclass('public.appointments') and conname = 'appointments_no_overlapping_active') as has_no_overlap_constraint,
        exists (select 1 from pg_trigger where tgrelid = to_regclass('public.appointments') and tgname = 'appointments_enforce_client_active_limit' and not tgisinternal) as has_client_limit_trigger,
        exists (select 1 from pg_trigger where tgrelid = to_regclass('public.appointments') and tgname = 'appointments_no_time_off_overlap' and not tgisinternal) as has_time_off_trigger,
        exists (select 1 from pg_trigger where tgrelid = to_regclass('public.businesses') and tgname = 'businesses_active_owner' and not tgisinternal) as has_active_owner_trigger
    `;

    const snapshot = data[0];
    const checksPassed = [
      check(
        "la base responde con el rol de runtime limitado",
        roleIsLimited,
        "El rol conectado no tiene los permisos esperados para la aplicación.",
      ),
      check(
        "existen al menos siete negocios demo activos",
        (snapshot?.business_count ?? 0) >= 7,
        "Faltan negocios ficticios activos en la base demo.",
      ),
      check(
        "los negocios demo tienen servicios y profesionales activos",
        (snapshot?.active_service_count ?? 0) >= 7 &&
          (snapshot?.active_staff_count ?? 0) >= 7 &&
          snapshot?.businesses_without_services === 0,
        "La base demo está incompleta: verifica servicios y profesionales.",
      ),
      check(
        "ningún negocio demo supera ocho reseñas",
        snapshot?.businesses_over_review_limit === 0,
        "Hay un negocio demo con más de ocho reseñas.",
      ),
      check(
        "las migraciones de privacidad y archivo están aplicadas",
        snapshot?.has_account_deletion_column === true &&
          snapshot?.has_business_archive_column === true,
        "Faltan columnas de la migración de eliminación de cuentas.",
      ),
      check(
        "las protecciones de reservas y negocio están instaladas",
        snapshot?.has_no_overlap_constraint === true &&
          snapshot?.has_client_limit_trigger === true &&
          snapshot?.has_time_off_trigger === true &&
          snapshot?.has_active_owner_trigger === true,
        "Falta una restricción o trigger de integridad en Neon Demo.",
      ),
    ];

    if (checksPassed.includes(false)) {
      process.exitCode = 1;
    } else {
      console.log("Neon Demo está lista para configurar en Vercel.");
    }
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "sin código";
    const message =
      error instanceof Error
        ? error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[URL oculta]")
        : "Error desconocido";
    console.error(
      `ERROR  No se pudo comprobar Neon Demo (${code}): ${message}`,
    );
    process.exitCode = 1;
  }
}
