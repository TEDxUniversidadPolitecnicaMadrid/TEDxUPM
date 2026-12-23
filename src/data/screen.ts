// Pantallas de la sala (WP-14). Contrato compartido por la API (api/screen.ts) y la web (/:lang/pantalla/).
import type { School } from './directory.js';
import type { Post } from './feed.js';

export const VIEWS = ['espera', 'llegadas', 'mapa', 'directo'] as const;
export type View = (typeof VIEWS)[number];

export type ScreenPost = Pick<Post, 'id' | 'author' | 'text' | 'image' | 'reactions' | 'createdAt'>; // de la más nueva a la más antigua
// Lo ve toda la sala: totales, nunca nombres. La excepción son las publicaciones, y solo las aprobadas.
export type ScreenData = { arrived: number; schools: { school: School; people: number }[]; posts: ScreenPost[] };

// Vistas con algo que enseñar. Sin `?vista=` rotan estas.
export const viewsOf = (data: ScreenData): View[] => VIEWS.filter(view =>
  view === 'llegadas' ? data.arrived > 0 : view === 'mapa' ? data.schools.length > 0 : view === 'directo' ? data.posts.length > 0 : true);
