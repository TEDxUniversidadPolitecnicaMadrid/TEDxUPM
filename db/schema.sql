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

-- Códigos de acceso pedidos en la ventana de un día, solo de correos con acceso (tope en api/auth.ts). Correo como HMAC-SHA256, nunca en claro.
create table if not exists otp_sends (
  email_hash text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

-- Boletín (lista de novedades). consented_at = fecha del consentimiento; un correo repetido no cambia nada. Correo normalizado.
create table if not exists subscribers (
  email text primary key check (email = lower(trim(email)) and char_length(email) <= 254),
  consented_at timestamptz not null default now()
);
