import type { Locale } from './event';

// Directorio de participantes (WP-07). Contrato compartido por la API (api/directory.ts) y la web (/:lang/directorio/).
// Listas cerradas: el servidor rechaza cualquier valor que no esté aquí.

export const SCHOOLS = {
  etsiae: { es: 'ETSI Aeronáutica y del Espacio', en: 'Aeronautical and Space Engineering (ETSIAE)' },
  etsiaab: { es: 'ETSI Agronómica, Alimentaria y de Biosistemas', en: 'Agronomic, Food and Biosystems Engineering (ETSIAAB)' },
  etsam: { es: 'ETS Arquitectura', en: 'Architecture (ETSAM)' },
  etsiccp: { es: 'ETSI Caminos, Canales y Puertos', en: 'Civil Engineering (ETSICCP)' },
  etsic: { es: 'ETSI Civil', en: 'Civil Engineering (ETSIC)' },
  etsidi: { es: 'ETSI y Diseño Industrial', en: 'Industrial Design Engineering (ETSIDI)' },
  etsem: { es: 'ETS Edificación', en: 'Building Engineering (ETSEM)' },
  etsii: { es: 'ETSI Industriales', en: 'Industrial Engineering (ETSII)' },
  etsiinf: { es: 'ETS Ingenieros Informáticos', en: 'Computer Science (ETSIINF)' },
  etsisi: { es: 'ETSI Sistemas Informáticos', en: 'Computer Systems Engineering (ETSISI)' },
  etsime: { es: 'ETSI Minas y Energía', en: 'Mining and Energy Engineering (ETSIME)' },
  etsimfmn: { es: 'ETSI Montes, Forestal y del Medio Natural', en: 'Forestry and Natural Environment (ETSIMFMN)' },
  etsin: { es: 'ETSI Navales', en: 'Naval Engineering (ETSIN)' },
  etsit: { es: 'ETSI Telecomunicación', en: 'Telecommunication Engineering (ETSIT)' },
  etsist: { es: 'ETSI Sistemas de Telecomunicación', en: 'Telecommunication Systems (ETSIST)' },
  etsitgc: { es: 'ETSI Topografía, Geodesia y Cartografía', en: 'Surveying, Geodesy and Cartography (ETSITGC)' },
  inef: { es: 'INEF, Ciencias de la Actividad Física y del Deporte', en: 'Sport Sciences (INEF)' },
  other: { es: 'Otra afiliación', en: 'Other affiliation' },
} satisfies Record<string, Record<Locale, string>>;

export const INTERESTS = {
  ai: { es: 'Inteligencia artificial', en: 'Artificial intelligence' },
  data: { es: 'Datos', en: 'Data' },
  cyber: { es: 'Ciberseguridad', en: 'Cybersecurity' },
  robotics: { es: 'Robótica', en: 'Robotics' },
  space: { es: 'Espacio', en: 'Space' },
  energy: { es: 'Energía', en: 'Energy' },
  sustainability: { es: 'Sostenibilidad', en: 'Sustainability' },
  mobility: { es: 'Movilidad', en: 'Mobility' },
  city: { es: 'Arquitectura y ciudad', en: 'Architecture and cities' },
  health: { es: 'Salud', en: 'Health' },
  startups: { es: 'Emprendimiento', en: 'Entrepreneurship' },
  design: { es: 'Diseño', en: 'Design' },
  education: { es: 'Educación', en: 'Education' },
  culture: { es: 'Arte y cultura', en: 'Arts and culture' },
  sport: { es: 'Deporte', en: 'Sport' },
  impact: { es: 'Impacto social', en: 'Social impact' },
} satisfies Record<string, Record<Locale, string>>;

// Etiqueta visible de la ficha (no da permisos). Cuál puede elegir cada rol: api/_directory.ts (roleLabelsFor).
export const ROLE_LABELS = {
  attendee: { es: 'Asistente', en: 'Attendee' },
  speaker: { es: 'Ponente', en: 'Speaker' },
  volunteer: { es: 'Voluntariado', en: 'Volunteer' },
  organizer: { es: 'Organización', en: 'Organizing team' },
} satisfies Record<string, Record<Locale, string>>;

export type School = keyof typeof SCHOOLS;
export type Interest = keyof typeof INTERESTS;
export type RoleLabel = keyof typeof ROLE_LABELS;

// Lo que la persona edita en «Mi cuenta». `visible` empieza en false (opt-in).
export type ProfileInput = {
  visible: boolean;
  school: School;
  affiliation: string | null; // solo si school === 'other' (≤ 100)
  occupation: string; // ≤ 100
  interests: Interest[]; // 1–5, sin repetir
  company: string | null; // ≤ 100
  bio: string | null; // ≤ 500
  roleLabel: RoleLabel | null; // etiqueta visible opcional de ROLE_LABELS, según el rol; no da permisos
  talkSlug: string | null; // solo ponentes; slug de `speakers` en src/data/final.ts
};

// Lo único que devuelve el directorio de cada persona (nunca correo, rol de permisos ni ids de sesión).
export type PublicProfile = Omit<ProfileInput, 'visible'> & { id: string; name: string };

// Acreditación para imprimir (WP-08): GET /api/passes/badges, solo admin. `qr` es un SVG.
export type Badge = { id: string; name: string; school: string; label: RoleLabel; qr: string };

// API (api/directory.ts, misma cookie de sesión que /api/auth):
//   GET /api/directory/me  → 200 { profile: ProfileInput | null } · 401 sin sesión
//   PUT /api/directory/me  ← ProfileInput → 200 { profile } · 400 { error } · 401
//   GET /api/directory     → 200 { me: string (id propio), people: PublicProfile[] } · 403 { error: 'NOT_VISIBLE' } si quien pide no está visible · 401
