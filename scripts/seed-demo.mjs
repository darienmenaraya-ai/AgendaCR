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
    "La URL demo comparte endpoint con producci\u00f3n o pruebas. No se insertaron datos.",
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
    "La base demo todav\u00eda no tiene el esquema. Ejecuta npm run db:migrate:demo primero.",
  );
}

const demoId = (number) =>
  `d0000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const clients = [
  { id: demoId(10), name: "Andrea Mora" },
  { id: demoId(11), name: "Sof\u00eda Vega" },
  { id: demoId(12), name: "Daniel Castro" },
  { id: demoId(13), name: "Luc\u00eda Arias" },
];

const businesses = [
  {
    id: demoId(20),
    owner: { id: demoId(1), name: "Cuenta de demostraci\u00f3n" },
    name: "Estudio Brisa Demo",
    slug: "agendacr-demo-estudio-brisa",
    staff: [
      { id: demoId(30), user: { id: demoId(2), name: "Valeria Sol\u00eds" } },
      { id: demoId(31), user: { id: demoId(3), name: "Mateo Rojas" } },
    ],
    services: [
      { id: demoId(40), name: "Corte cl\u00e1sico", duration: 30, price: 6500 },
      { id: demoId(41), name: "Corte y barba", duration: 60, price: 11000 },
      {
        id: demoId(42),
        name: "Asesor\u00eda de estilo",
        duration: 45,
        price: 8500,
      },
    ],
    hours: { start: "09:00", end: "17:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(50), code: "BRISA10" },
    appointmentIdStart: 100,
    appointmentCount: 8,
    reviewRatings: [5, 5, 5, 5, 5, 4],
  },
  {
    id: demoId(21),
    owner: { id: demoId(4), name: "Cuenta demo de belleza" },
    name: "Loto Est\u00e9tica Demo",
    slug: "agendacr-demo-loto-estetica",
    staff: [
      { id: demoId(32), user: { id: demoId(5), name: "Camila Navarro" } },
      { id: demoId(33), user: { id: demoId(6), name: "Diego Salas" } },
    ],
    services: [
      { id: demoId(43), name: "Limpieza facial", duration: 60, price: 18000 },
      {
        id: demoId(44),
        name: "Manicure cl\u00e1sico",
        duration: 45,
        price: 9000,
      },
      {
        id: demoId(45),
        name: "Masaje relajante",
        duration: 60,
        price: 22000,
      },
    ],
    hours: { start: "08:00", end: "16:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(51), code: "LOTO10" },
    appointmentIdStart: 110,
    appointmentCount: 6,
    reviewRatings: [5, 5, 4, 4],
  },
  {
    id: demoId(22),
    owner: { id: demoId(7), name: "Cuenta demo de bienestar" },
    name: "Cl\u00ednica Sonrisa Demo",
    slug: "agendacr-demo-clinica-sonrisa",
    staff: [
      { id: demoId(34), user: { id: demoId(8), name: "Elena Vargas" } },
      { id: demoId(35), user: { id: demoId(9), name: "Tom\u00e1s Le\u00f3n" } },
    ],
    services: [
      {
        id: demoId(46),
        name: "Valoraci\u00f3n general",
        duration: 30,
        price: 12000,
      },
      {
        id: demoId(47),
        name: "Limpieza dental",
        duration: 45,
        price: 24000,
      },
      {
        id: demoId(48),
        name: "Blanqueamiento dental",
        duration: 60,
        price: 55000,
      },
    ],
    hours: { start: "08:00", end: "17:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(52), code: "SONRISA10" },
    appointmentIdStart: 120,
    appointmentCount: 6,
    reviewRatings: [5, 5, 4, 4, 4, 4],
  },
  {
    id: demoId(23),
    owner: { id: demoId(14), name: "Cuenta demo deportiva" },
    name: "Canchas Horizonte Demo",
    slug: "agendacr-demo-canchas-horizonte",
    staff: [
      { id: demoId(36), user: { id: demoId(15), name: "Andr\u00e9s Solano" } },
      { id: demoId(37), user: { id: demoId(16), name: "Gabriel Ruiz" } },
    ],
    services: [
      {
        id: demoId(49),
        name: "Cancha de f\u00fatbol 5",
        duration: 60,
        price: 18000,
      },
      {
        id: demoId(50),
        name: "Cancha de f\u00fatbol 7",
        duration: 90,
        price: 32000,
      },
      {
        id: demoId(51),
        name: "Entrenamiento grupal",
        duration: 60,
        price: 25000,
      },
    ],
    hours: { start: "07:00", end: "21:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(53), code: "HORIZONTE10" },
    appointmentIdStart: 130,
    appointmentCount: 6,
    reviewRatings: [5, 4, 4, 4, 4],
  },
  {
    id: demoId(24),
    owner: { id: demoId(17), name: "Cuenta demo de ciclismo" },
    name: "Ruta Verde Taller Demo",
    slug: "agendacr-demo-ruta-verde",
    staff: [
      { id: demoId(38), user: { id: demoId(18), name: "Alex Mendez" } },
      { id: demoId(39), user: { id: demoId(19), name: "Paula Jimenez" } },
    ],
    services: [
      {
        id: demoId(52),
        name: "Ajuste general de bicicleta",
        duration: 60,
        price: 12000,
      },
      { id: demoId(53), name: "Cambio de llanta", duration: 30, price: 6000 },
      {
        id: demoId(54),
        name: "Mantenimiento completo",
        duration: 90,
        price: 24000,
      },
    ],
    hours: { start: "08:00", end: "17:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(70), code: "RUTAVERDE10" },
    appointmentIdStart: 140,
    appointmentCount: 6,
    reviewRatings: [5, 5, 5],
  },
  {
    id: demoId(25),
    owner: { id: demoId(20), name: "Cuenta demo de yoga" },
    name: "Amanecer Yoga Demo",
    slug: "agendacr-demo-amanecer-yoga",
    staff: [
      { id: demoId(40), user: { id: demoId(21), name: "Teresa Leon" } },
      { id: demoId(41), user: { id: demoId(22), name: "Luis Campos" } },
    ],
    services: [
      {
        id: demoId(55),
        name: "Clase privada de yoga",
        duration: 60,
        price: 15000,
      },
      {
        id: demoId(56),
        name: "Clase grupal de yoga",
        duration: 60,
        price: 6000,
      },
      {
        id: demoId(57),
        name: "Sesion de movilidad",
        duration: 45,
        price: 12000,
      },
    ],
    hours: { start: "07:00", end: "18:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(71), code: "AMANECER10" },
    appointmentIdStart: 150,
    appointmentCount: 6,
    reviewRatings: [5, 5, 5, 5, 4, 4],
  },
  {
    id: demoId(26),
    owner: { id: demoId(23), name: "Cuenta demo de mascotas" },
    name: "Patitas Veterinaria Demo",
    slug: "agendacr-demo-patitas-veterinaria",
    staff: [
      { id: demoId(42), user: { id: demoId(24), name: "Valentina Cruz" } },
      { id: demoId(43), user: { id: demoId(25), name: "Marco Salas" } },
    ],
    services: [
      {
        id: demoId(58),
        name: "Consulta veterinaria general",
        duration: 30,
        price: 18000,
      },
      {
        id: demoId(59),
        name: "Vacunacion de rutina",
        duration: 30,
        price: 9000,
      },
      {
        id: demoId(60),
        name: "Control de mascota",
        duration: 30,
        price: 12000,
      },
    ],
    hours: { start: "08:00", end: "17:00", weekdays: [1, 2, 3, 4, 5, 6] },
    promotion: { id: demoId(72), code: "PATITAS10" },
    appointmentIdStart: 160,
    appointmentCount: 6,
    reviewRatings: [4, 4],
  },
];

for (const business of businesses) {
  if (
    business.reviewRatings.length > 8 ||
    business.reviewRatings.length > business.appointmentCount
  ) {
    throw new Error(`Invalid demo review count for ${business.slug}.`);
  }
}

for (const business of businesses) {
  const businessUsers = [
    business.owner,
    ...business.staff.map(({ user }) => user),
  ];

  for (const [index, client] of clients.entries()) {
    businessUsers.push({
      id: client.id,
      name: client.name,
      email: `cliente${index + 1}@demo.agendacr.invalid`,
    });
  }

  for (const person of businessUsers) {
    const email =
      person.email ?? `${person.id.slice(-4)}@demo.agendacr.invalid`;

    await sql`
      insert into users (id, name, email, email_verified)
      values (${person.id}::uuid, ${person.name}, ${email}, false)
      on conflict (id) do update set name = excluded.name, email = excluded.email
    `;
  }

  await sql`
    insert into businesses (id, owner_id, name, slug, timezone, phone, whatsapp)
    values (
      ${business.id}::uuid,
      ${business.owner.id}::uuid,
      ${business.name},
      ${business.slug},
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

  for (const service of business.services) {
    await sql`
      insert into services (id, business_id, name, duration_minutes, price_crc, active)
      values (
        ${service.id}::uuid,
        ${business.id}::uuid,
        ${service.name},
        ${service.duration},
        ${service.price},
        true
      )
      on conflict (id) do update set
        name = excluded.name,
        duration_minutes = excluded.duration_minutes,
        price_crc = excluded.price_crc,
        active = true
    `;
  }

  for (const member of business.staff) {
    await sql`
      insert into staff (id, business_id, user_id, display_name, active)
      values (
        ${member.id}::uuid,
        ${business.id}::uuid,
        ${member.user.id}::uuid,
        ${member.user.name},
        true
      )
      on conflict (id) do update set
        display_name = excluded.display_name,
        active = true
    `;

    for (const service of business.services) {
      await sql`
        insert into staff_services (staff_id, service_id, business_id)
        values (${member.id}::uuid, ${service.id}::uuid, ${business.id}::uuid)
        on conflict (staff_id, service_id, business_id) do nothing
      `;
    }

    for (const weekday of business.hours.weekdays) {
      await sql`
        insert into working_hours (staff_id, weekday, start_time, end_time)
        values (
          ${member.id}::uuid,
          ${weekday},
          ${business.hours.start},
          ${business.hours.end}
        )
        on conflict (staff_id, weekday, start_time) do update
        set end_time = excluded.end_time
      `;
    }
  }

  const appointments = [];
  for (let index = 0; index < business.appointmentCount; index += 1) {
    const startsAt = new Date();
    startsAt.setUTCHours(16 + (index % 3), 0, 0, 0);
    startsAt.setUTCDate(startsAt.getUTCDate() - (index + 1) * 2);
    while (startsAt.getUTCDay() === 0) {
      startsAt.setUTCDate(startsAt.getUTCDate() - 1);
    }

    const service = business.services[index % business.services.length];
    const staffMember = business.staff[index % business.staff.length];
    const endsAt = new Date(startsAt.getTime() + service.duration * 60_000);
    const appointment = {
      id: demoId(business.appointmentIdStart + index),
      clientId: clients[index % clients.length].id,
      staffId: staffMember.id,
      serviceId: service.id,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      price: service.price,
    };
    appointments.push(appointment);

    await sql`
      insert into appointments (
        id, business_id, staff_id, service_id, client_id, starts_at, ends_at,
        price_crc, discount_crc, total_price_crc, status
      ) values (
        ${appointment.id}::uuid,
        ${business.id}::uuid,
        ${appointment.staffId}::uuid,
        ${appointment.serviceId}::uuid,
        ${appointment.clientId}::uuid,
        ${appointment.startsAt}::timestamptz,
        ${appointment.endsAt}::timestamptz,
        ${appointment.price},
        0,
        ${appointment.price},
        'completed'
      )
      on conflict (id) do update set
        starts_at = excluded.starts_at,
        ends_at = excluded.ends_at,
        status = 'completed'
    `;
  }

  const reviewComments = [
    "Muy buena atenci\u00f3n y el resultado qued\u00f3 excelente.",
    "El proceso fue puntual y el servicio, muy profesional.",
    "Me ayudaron a elegir una opci\u00f3n que se adapta a m\u00ed.",
    "Un espacio agradable; volver\u00eda sin dudarlo.",
    "La reserva fue sencilla y me atendieron a la hora acordada.",
    "Excelente experiencia de principio a fin.",
  ];

  for (let index = 0; index < business.reviewRatings.length; index += 1) {
    await sql`
      insert into business_reviews (appointment_id, rating, comment)
      values (
        ${appointments[index].id}::uuid,
        ${business.reviewRatings[index]},
        ${reviewComments[index % reviewComments.length]}
      )
      on conflict (appointment_id) do update set
        rating = excluded.rating,
        comment = excluded.comment
    `;
  }

  for (
    let index = business.reviewRatings.length;
    index < appointments.length;
    index += 1
  ) {
    await sql`
      delete from business_reviews
      where appointment_id = ${appointments[index].id}::uuid
    `;
  }

  const costaRicaDateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Costa_Rica",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const datePart = (type) =>
    costaRicaDateParts.find((part) => part.type === type)?.value ?? "";
  const todayCostaRica = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
  const promotionStart = new Date(`${todayCostaRica}T12:00:00-06:00`);
  const promotionEnd = new Date(promotionStart);
  promotionEnd.setUTCDate(promotionEnd.getUTCDate() + 60);

  await sql`
    insert into promotions (
      id, business_id, code, discount_type, discount_value,
      starts_on, ends_on, active
    ) values (
      ${business.promotion.id}::uuid,
      ${business.id}::uuid,
      ${business.promotion.code},
      'percentage',
      10,
      ${promotionStart.toISOString().slice(0, 10)},
      ${promotionEnd.toISOString().slice(0, 10)},
      true
    )
    on conflict (id) do update set
      code = excluded.code,
      discount_type = excluded.discount_type,
      discount_value = excluded.discount_value,
      starts_on = excluded.starts_on,
      ends_on = excluded.ends_on,
      active = true
  `;
}

const counts = await sql`
  select
    (select count(*)::int from businesses where slug like 'agendacr-demo-%') as businesses,
    (select count(*)::int from services where business_id in (select id from businesses where slug like 'agendacr-demo-%')) as services,
    (select count(*)::int from staff where business_id in (select id from businesses where slug like 'agendacr-demo-%')) as staff,
    (select count(*)::int from working_hours where staff_id in (select id from staff where business_id in (select id from businesses where slug like 'agendacr-demo-%'))) as working_hours,
    (select count(*)::int from appointments where business_id in (select id from businesses where slug like 'agendacr-demo-%') and status = 'completed') as completed_appointments,
    (select count(*)::int from business_reviews r inner join appointments a on a.id = r.appointment_id where a.business_id in (select id from businesses where slug like 'agendacr-demo-%')) as reviews,
    (select count(*)::int from promotions where business_id in (select id from businesses where slug like 'agendacr-demo-%') and active = true) as promotions
`;

const expectedCounts = {
  businesses: 7,
  services: 21,
  staff: 14,
  working_hours: 84,
  completed_appointments: 44,
  reviews: 32,
  promotions: 7,
};

for (const [table, expected] of Object.entries(expectedCounts)) {
  if (Number(counts[0]?.[table]) !== expected) {
    throw new Error(
      `No se pudo verificar la cantidad esperada de datos: ${table}.`,
    );
  }
}

for (const business of businesses) {
  const matchingBusiness = await sql`
    select id from businesses
    where id = ${business.id}::uuid
      and slug = ${business.slug}
      and name = ${business.name}
  `;

  if (matchingBusiness.length !== 1) {
    throw new Error(`Could not verify demo business ${business.slug}.`);
  }

  if (business.reviewRatings.length > 8) {
    throw new Error(`Too many demo reviews configured for ${business.slug}.`);
  }

  const reviewSummary = await sql`
    select count(*)::int as count, avg(rating)::float8 as average
    from business_reviews
    where appointment_id in (
      select id from appointments
      where business_id = ${business.id}::uuid
        and id >= ${demoId(business.appointmentIdStart)}::uuid
        and id < ${demoId(business.appointmentIdStart + business.appointmentCount)}::uuid
    )
  `;
  const expectedAverage =
    business.reviewRatings.reduce((sum, rating) => sum + rating, 0) /
    business.reviewRatings.length;

  if (
    Number(reviewSummary[0]?.count) !== business.reviewRatings.length ||
    Math.abs(Number(reviewSummary[0]?.average) - expectedAverage) > 0.001
  ) {
    throw new Error(
      `Could not verify review count or rating for ${business.slug}.`,
    );
  }
}

console.log(
  "Fictional data is ready in Neon Demo: 7 businesses across different service categories.",
);
console.log(
  "Verified counts: 7 businesses, 21 services, 14 professionals, 84 working-hour blocks, 44 completed appointments, 32 reviews (2-6 per business; maximum allowed: 8) and 7 promotions.",
);
console.log(
  "Todos los perfiles usan datos ficticios, direcciones .invalid y no tienen contrase\u00f1as ni cuentas de acceso.",
);
