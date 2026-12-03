import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });

const demoUrl = process.env.DATABASE_DEMO_URL;
const protectedUrls = [
  process.env.DATABASE_URL,
  process.env.DATABASE_TEST_URL,
].filter(Boolean);

if (!demoUrl) {
  throw new Error("Falta DATABASE_DEMO_URL en .env.local.");
}

const demoHost = new URL(demoUrl).hostname.replace("-pooler", "");
if (
  protectedUrls.some(
    (url) => new URL(url).hostname.replace("-pooler", "") === demoHost,
  )
) {
  throw new Error(
    "La URL demo comparte endpoint con producción o pruebas. No se insertaron datos.",
  );
}

const sql = neon(demoUrl);
const schemaResult = await sql`
  select
    exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'businesses'
    ) as has_businesses,
    exists (
      select 1 from information_schema.tables
      where table_schema = 'drizzle_demo' and table_name = '__drizzle_migrations'
    ) as has_demo_migrations
`;

if (!schemaResult[0]?.has_businesses || !schemaResult[0]?.has_demo_migrations) {
  throw new Error(
    "La base demo todavía no tiene el esquema. Ejecuta npm run db:migrate:demo primero.",
  );
}

const ids = {
  owner: "d0000000-0000-4000-8000-000000000001",
  staffOneUser: "d0000000-0000-4000-8000-000000000002",
  staffTwoUser: "d0000000-0000-4000-8000-000000000003",
  clients: [
    "d0000000-0000-4000-8000-000000000010",
    "d0000000-0000-4000-8000-000000000011",
    "d0000000-0000-4000-8000-000000000012",
    "d0000000-0000-4000-8000-000000000013",
  ],
  business: "d0000000-0000-4000-8000-000000000020",
  staff: [
    "d0000000-0000-4000-8000-000000000030",
    "d0000000-0000-4000-8000-000000000031",
  ],
  services: [
    "d0000000-0000-4000-8000-000000000040",
    "d0000000-0000-4000-8000-000000000041",
    "d0000000-0000-4000-8000-000000000042",
  ],
  promotion: "d0000000-0000-4000-8000-000000000050",
};

const users = [
  [ids.owner, "Cuenta de demostración", "owner@demo.agendacr.invalid"],
  [ids.staffOneUser, "Valeria Solís", "valeria@demo.agendacr.invalid"],
  [ids.staffTwoUser, "Mateo Rojas", "mateo@demo.agendacr.invalid"],
  ...ids.clients.map((id, index) => [
    id,
    ["Andrea Mora", "Sofía Vega", "Daniel Castro", "Lucía Arias"][index],
    `cliente${index + 1}@demo.agendacr.invalid`,
  ]),
];

for (const [id, name, email] of users) {
  await sql`
    insert into users (id, name, email, email_verified)
    values (${id}::uuid, ${name}, ${email}, false)
    on conflict (id) do update set name = excluded.name, email = excluded.email
  `;
}

await sql`
  insert into businesses (id, owner_id, name, slug, timezone, phone, whatsapp)
  values (
    ${ids.business}::uuid,
    ${ids.owner}::uuid,
    'Estudio Brisa Demo',
    'agendacr-demo-estudio-brisa',
    'America/Costa_Rica',
    null,
    null
  )
  on conflict (id) do update set
    name = excluded.name,
    slug = excluded.slug,
    timezone = excluded.timezone,
    phone = null,
    whatsapp = null
`;

const services = [
  [ids.services[0], "Corte clásico", 30, 6500],
  [ids.services[1], "Corte y barba", 60, 11000],
  [ids.services[2], "Asesoría de estilo", 45, 8500],
];

for (const [id, name, duration, price] of services) {
  await sql`
    insert into services (id, business_id, name, duration_minutes, price_crc, active)
    values (${id}::uuid, ${ids.business}::uuid, ${name}, ${duration}, ${price}, true)
    on conflict (id) do update set
      name = excluded.name,
      duration_minutes = excluded.duration_minutes,
      price_crc = excluded.price_crc,
      active = true
  `;
}

const staffRows = [
  [ids.staff[0], ids.staffOneUser, "Valeria Solís"],
  [ids.staff[1], ids.staffTwoUser, "Mateo Rojas"],
];

for (const [id, userId, displayName] of staffRows) {
  await sql`
    insert into staff (id, business_id, user_id, display_name, active)
    values (${id}::uuid, ${ids.business}::uuid, ${userId}::uuid, ${displayName}, true)
    on conflict (id) do update set display_name = excluded.display_name, active = true
  `;
}

for (const staffId of ids.staff) {
  for (const serviceId of ids.services) {
    await sql`
      insert into staff_services (staff_id, service_id, business_id)
      values (${staffId}::uuid, ${serviceId}::uuid, ${ids.business}::uuid)
      on conflict (staff_id, service_id, business_id) do nothing
    `;
  }

  for (const weekday of [1, 2, 3, 4, 5, 6]) {
    await sql`
      insert into working_hours (staff_id, weekday, start_time, end_time)
      values (${staffId}::uuid, ${weekday}, '09:00', '17:00')
      on conflict (staff_id, weekday, start_time) do update set end_time = excluded.end_time
    `;
  }
}

const today = new Date();
const appointments = [];
for (let index = 0; index < 8; index += 1) {
  const date = new Date(today);
  date.setUTCDate(date.getUTCDate() - (index * 6 + 4));
  date.setUTCHours(16 + (index % 3), 0, 0, 0);
  const serviceIndex = index % services.length;
  const duration = services[serviceIndex][2];
  const endsAt = new Date(date.getTime() + duration * 60_000);
  appointments.push({
    id: `d0000000-0000-4000-8000-${String(100 + index).padStart(12, "0")}`,
    clientId: ids.clients[index % ids.clients.length],
    staffId: ids.staff[index % ids.staff.length],
    serviceId: ids.services[serviceIndex],
    startsAt: date.toISOString(),
    endsAt: endsAt.toISOString(),
    price: services[serviceIndex][3],
  });
}

for (const appointment of appointments) {
  await sql`
    insert into appointments (
      id, business_id, staff_id, service_id, client_id, starts_at, ends_at,
      price_crc, discount_crc, total_price_crc, status
    ) values (
      ${appointment.id}::uuid, ${ids.business}::uuid, ${appointment.staffId}::uuid,
      ${appointment.serviceId}::uuid, ${appointment.clientId}::uuid,
      ${appointment.startsAt}::timestamptz, ${appointment.endsAt}::timestamptz,
      ${appointment.price}, 0, ${appointment.price}, 'completed'
    )
    on conflict (id) do update set
      starts_at = excluded.starts_at,
      ends_at = excluded.ends_at,
      status = 'completed'
  `;
}

const comments = [
  "Muy buena atención y el resultado quedó excelente.",
  "El proceso fue puntual y el servicio, muy profesional.",
  "Me ayudaron a elegir un estilo que se adapta a mí.",
  "Un espacio agradable; volvería sin dudarlo.",
  "La reserva fue sencilla y me atendieron a la hora acordada.",
  "Excelente experiencia de principio a fin.",
];

for (let index = 0; index < 6; index += 1) {
  await sql`
    insert into business_reviews (appointment_id, rating, comment)
    values (${appointments[index].id}::uuid, ${index === 2 ? 4 : 5}, ${comments[index]})
    on conflict (appointment_id) do update set
      rating = excluded.rating,
      comment = excluded.comment
  `;
}

const costaRicaDateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Costa_Rica",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).formatToParts(new Date());
const costaRicaDatePart = (type) =>
  costaRicaDateParts.find((part) => part.type === type)?.value ?? "";
const todayCostaRica = `${costaRicaDatePart("year")}-${costaRicaDatePart("month")}-${costaRicaDatePart("day")}`;
const now = new Date(`${todayCostaRica}T12:00:00-06:00`);
const endDate = new Date(now);
endDate.setUTCDate(endDate.getUTCDate() + 60);
await sql`
  insert into promotions (
    id, business_id, code, discount_type, discount_value,
    starts_on, ends_on, active
  ) values (
    ${ids.promotion}::uuid, ${ids.business}::uuid, 'BRISA10',
    'percentage', 10, ${now.toISOString().slice(0, 10)},
    ${endDate.toISOString().slice(0, 10)}, true
  )
  on conflict (id) do update set
    code = excluded.code,
    discount_type = excluded.discount_type,
    discount_value = excluded.discount_value,
    starts_on = excluded.starts_on,
    ends_on = excluded.ends_on,
    active = true
`;

const counts = await sql`
  select
    (select count(*)::int from businesses where id = ${ids.business}::uuid) as businesses,
    (select count(*)::int from services where business_id = ${ids.business}::uuid) as services,
    (select count(*)::int from staff where business_id = ${ids.business}::uuid) as staff,
    (select count(*)::int from working_hours where staff_id in (${ids.staff[0]}::uuid, ${ids.staff[1]}::uuid)) as working_hours,
    (select count(*)::int from appointments where business_id = ${ids.business}::uuid and status = 'completed') as completed_appointments,
    (select count(*)::int from business_reviews r inner join appointments a on a.id = r.appointment_id where a.business_id = ${ids.business}::uuid) as reviews,
    (select count(*)::int from promotions where id = ${ids.promotion}::uuid and active = true) as promotions
`;

const expectedCounts = {
  businesses: 1,
  services: 3,
  staff: 2,
  working_hours: 12,
  completed_appointments: 8,
  reviews: 6,
  promotions: 1,
};

for (const [table, expected] of Object.entries(expectedCounts)) {
  if (Number(counts[0]?.[table]) !== expected) {
    throw new Error(
      `No se pudo verificar la cantidad esperada de datos: ${table}.`,
    );
  }
}

console.log(
  "Datos ficticios listos en la base demo: Estudio Brisa Demo, servicios, equipo, horarios, historial con reseñas y promoción.",
);
console.log(
  "Verificación: 1 negocio, 3 servicios, 2 profesionales, 12 bloques de horario, 8 citas pasadas y 6 reseñas.",
);
console.log(
  "Los perfiles de muestra no tienen cuentas de acceso ni contraseñas; no uses información real en esta base.",
);
