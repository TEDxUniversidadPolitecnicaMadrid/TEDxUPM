-- Esquema de la base (Neon Postgres). Se aplica con `npm run db:migrate`; se puede repetir sin romper nada.
-- Tablas de Better Auth 1.7 (generadas con su getMigrations: emailOTP + rateLimit en base). Si se actualiza Better Auth, regenerar.
create table if not exists "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create table if not exists "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table if not exists "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);
create table if not exists "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create table if not exists "rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);
create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- Invitaciones: quién puede entrar y con qué rol (además de ADMIN_EMAILS). Activa = revoked_at nulo. Correo normalizado.
create table if not exists invitations (
  email text primary key check (email = lower(trim(email))),
  role text not null check (role in ('attendee', 'speaker', 'staff', 'admin')),
  name text check (char_length(name) <= 100),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- La invitación es también el pase: `pass_token` es lo que lleva el QR (122 bits aleatorios). Una compra (WP-05) crea la misma fila con
-- source = 'purchase'. Solo una devolución (revoked_by = 'refund') se deshace volviendo a comprar; lo que revoca un admin, no. Reglas en api/_access.ts y api/passes.ts.
alter table invitations
  add column if not exists id uuid not null unique default gen_random_uuid(),
  add column if not exists source text not null default 'invitation' check (source in ('invitation', 'purchase')),
  add column if not exists revoked_by text check (revoked_by in ('admin', 'refund')),
  add column if not exists pass_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  add column if not exists pass_sent_at timestamptz,
  add column if not exists pass_failed_at timestamptz,
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by text;

-- Registro de cobros y devoluciones, uno por referencia de la pasarela. Los avisos pueden llegar repetidos o al revés: por eso una
-- devolución puede existir antes que su cobro (sin correo todavía).
create table if not exists purchases (
  reference text primary key,
  email text check (email = lower(trim(email))),
  paid_at timestamptz,
  refunded_at timestamptz
);
create index if not exists purchases_email_idx on purchases (email);

-- Códigos de acceso pedidos en la ventana de un día, solo de correos con acceso (tope en api/auth.ts). Correo como HMAC-SHA256, nunca en claro.
create table if not exists otp_sends (
  email_hash text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

-- Boletín: correo normalizado y fecha del consentimiento en consented_at.
create table if not exists subscribers (
  email text primary key check (email = lower(trim(email)) and char_length(email) <= 254),
  consented_at timestamptz not null default now()
);

alter table subscribers
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmation_token_hash text,
  add column if not exists confirmation_expires_at timestamptz,
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists unsubscribe_id uuid not null default gen_random_uuid();

create unique index if not exists subscribers_confirmation_token_hash_idx on subscribers (confirmation_token_hash) where confirmation_token_hash is not null;
create unique index if not exists subscribers_unsubscribe_id_idx on subscribers (unsubscribe_id);

-- Ficha del directorio (WP-07). Opt-in: visible empieza en false. Borrar la cuenta borra la ficha (cascade).
-- Las listas cerradas (escuela, intereses) y el slug de la charla se comprueban en api/_directory.ts; aquí, solo longitudes.
create table if not exists profiles (
  user_id text primary key references "user" ("id") on delete cascade,
  visible boolean not null default false,
  school text not null check (char_length(school) <= 20),
  affiliation text check (char_length(affiliation) <= 100),
  occupation text not null check (char_length(occupation) between 1 and 100),
  interests text[] not null check (cardinality(interests) between 1 and 5),
  company text check (char_length(company) <= 100),
  bio text check (char_length(bio) <= 500),
  role_label text check (char_length(role_label) <= 40),
  talk_slug text check (char_length(talk_slug) <= 100),
  updated_at timestamptz not null default now()
);
-- Una charla solo puede estar enlazada a una ficha (los null no cuentan).
create unique index if not exists profiles_talk_slug_key on profiles (talk_slug);

-- Feed en directo (WP-11). Borrar la cuenta borra sus publicaciones, comentarios y reacciones (cascade).
create table if not exists posts (
  id bigint generated always as identity primary key,
  user_id text not null references "user" ("id") on delete cascade,
  text text not null check (char_length(text) <= 500),
  mentions jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists posts_user_idx on posts (user_id, created_at desc);
-- ponytail: imágenes en Postgres (reducidas en el navegador, ≤ 2 MB). Si el feed crece por encima de unas 1.000 fotos, pasarlas a Vercel Blob.
create table if not exists post_images (
  id uuid primary key default gen_random_uuid(),
  post_id bigint not null unique references posts (id) on delete cascade,
  type text not null check (type in ('image/jpeg', 'image/png', 'image/webp')),
  data bytea not null check (octet_length(data) <= 2097152)
);
create table if not exists post_comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references posts (id) on delete cascade,
  user_id text not null references "user" ("id") on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  mentions jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on post_comments (post_id, id);
create index if not exists post_comments_user_idx on post_comments (user_id, created_at desc);
create table if not exists post_reactions (
  post_id bigint not null references posts (id) on delete cascade,
  user_id text not null references "user" ("id") on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  primary key (post_id, user_id, emoji)
);
-- Ritmo y tope diario por persona. Aparte de posts para que borrar lo publicado no devuelva cupo.
create table if not exists feed_usage (
  user_id text primary key references "user" ("id") on delete cascade,
  post_at timestamptz,
  comment_at timestamptz,
  day date not null default current_date,
  images integer not null default 0
);
-- Cuándo se puede publicar en el feed. Una sola fila; la cambia un admin desde el propio feed.
create table if not exists feed_window (
  id boolean primary key default true check (id),
  opens_at timestamptz not null,
  closes_at timestamptz not null check (closes_at > opens_at)
);
insert into feed_window (opens_at, closes_at) values ('2027-02-26 08:00+01', '2027-02-26 23:00+01') on conflict do nothing;
