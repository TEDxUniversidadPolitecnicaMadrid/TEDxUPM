// Reglas de acceso, sin dependencias para poder probarlas solas. El guion bajo evita que Vercel la publique como función.
export const ROLES = ['attendee', 'speaker', 'staff', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const normalizeEmail = (email: unknown) => (typeof email === 'string' ? email.trim().toLowerCase() : '');
export const isEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const adminEmails = (env: string | undefined) => (env ?? '').split(',').map(normalizeEmail).filter(Boolean);

// ADMIN_EMAILS (separados por comas) manda sobre la invitación; sin ninguna de las dos, no hay acceso (null).
export function resolveRole(email: string, adminEmailsEnv: string | undefined, invitationRole: Role | null): Role | null {
  return adminEmails(adminEmailsEnv).includes(normalizeEmail(email)) ? 'admin' : invitationRole;
}

// Errores al invitar o revocar. Nadie se cambia el rol ni se revoca a sí mismo. A quien está en ADMIN_EMAILS no se le
// revoca desde la web (su acceso no depende de la invitación): se quita de la variable.
export function invitationError(selfEmail: string, input: { email: string; role?: unknown; name?: unknown }, action: 'invite' | 'revoke', adminEmailsEnv?: string) {
  if (!isEmail(input.email)) return 'INVALID_EMAIL';
  if (input.email === normalizeEmail(selfEmail)) return 'SELF';
  if (action === 'revoke') return resolveRole(input.email, adminEmailsEnv, null) ? 'ADMIN_ENV' : null;
  if (!ROLES.includes(input.role as Role)) return 'INVALID_ROLE';
  if (input.name !== undefined && (typeof input.name !== 'string' || input.name.trim().length > 100)) return 'INVALID_NAME';
  return null;
}

// Dar o quitar el rol admin (invitar como admin, revocar o rebajar una invitación admin) solo lo hace quien está en ADMIN_EMAILS:
// un admin invitado no puede crear más admins ni echar a otros.
export const canManageRoles = (selfEmail: string, adminEmailsEnv: string | undefined, ...roles: unknown[]) =>
  !roles.includes('admin') || resolveRole(selfEmail, adminEmailsEnv, null) === 'admin';
