import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { INTERESTS, SCHOOLS, type PublicProfile, type School } from '../data/directory';
import type { Locale } from '../data/event';
import { DirectoryCard, initialsOf, schoolOf } from './DirectoryCard';

const t = {
  es: {
    title: 'Mapa por escuela',
    hint: 'Selecciona a alguien para ver con quién comparte intereses.',
    you: 'Tú',
    nobody: 'No hay nadie seleccionado.',
    more: (n: number) => `Ver ${n} más`,
    enter: 'Pulsa una escuela para acercarte.',
    zoomIn: 'Acercar', zoomOut: 'Alejar', all: 'Ver todo el mapa', findMe: 'Ir a tu ficha',
    connections: 'Intereses en común',
    none: 'No comparte intereses con las personas de esta vista.',
  },
  en: {
    title: 'Map by school',
    hint: 'Select someone to see who shares their interests.',
    you: 'You',
    nobody: 'Nobody is selected.',
    more: (n: number) => `Show ${n} more`,
    enter: 'Select a school to zoom in.',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', all: 'See the whole map', findMe: 'Go to your profile',
    connections: 'Shared interests',
    none: 'They share no interests with anyone in this view.',
  },
};

export function sharedInterests(a: PublicProfile, b: PublicProfile) {
  return a.interests.filter(interest => b.interests.includes(interest));
}

type Point = { x: number; y: number };

// Reparto en espiral (como las pipas de un girasol): mucho más compacto que un corro cuando hay mucha gente. Con 30, entre centros quedan 46 como mínimo.
function inSpiral(index: number): Point {
  const radius = 30 * Math.sqrt(index + .5), angle = index * 2.39996;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

function onCircle(index: number, count: number, radius: number): Point {
  const angle = 2 * Math.PI * index / count - Math.PI / 2;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

// Ancho que puede ocupar el nombre de una escuela sin pisar a las de al lado.
const labelWidth = (radius: number) => Math.max(112, 2 * radius + 56);

// Escuelas en corro, cada una con el sitio que necesita: el radio es el menor en el que caben todas sin tocarse.
function inRing(sizes: number[]): Point[] {
  if (sizes.length < 2) return sizes.map(() => ({ x: 0, y: 0 }));
  const gaps = sizes.map((size, i) => size + sizes[(i + 1) % sizes.length]);
  const angles = (radius: number) => gaps.map(gap => 2 * Math.asin(Math.min(1, gap / 2 / radius)));
  let low = Math.max(...gaps) / 2, high = gaps.reduce((sum, gap) => sum + gap, 0);
  for (let i = 0; i < 40; i++) {
    const radius = (low + high) / 2;
    if (angles(radius).reduce((sum, angle) => sum + angle, 0) > 2 * Math.PI) low = radius; else high = radius;
  }
  let angle = -Math.PI / 2;
  return angles(high).map(step => {
    const point = { x: high * Math.cos(angle), y: high * Math.sin(angle) };
    angle += step;
    return point;
  });
}

// Solo mira el id y la escuela: las pantallas de la sala lo usan con puntos anónimos.
export function layoutDirectory<T extends Pick<PublicProfile, 'id' | 'school'>>(people: T[]) {
  const schools: Partial<Record<School, T[]>> = {};
  for (const person of people) (schools[person.school] ??= []).push(person);
  const groups = (Object.keys(SCHOOLS) as School[]).flatMap(school => {
    const members = schools[school];
    if (!members) return [];
    const spiral = members.length > 8;
    const radius = members.length === 1 ? 0 : spiral ? 30 * Math.sqrt(members.length - .5) : Math.max(30, 23 / Math.sin(Math.PI / members.length));
    return [{ school, radius, spiral, members: members.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) }];
  });
  // Con mucha gente se deja más hueco para los nombres, que crecen al alejar el mapa.
  const centers = inRing(groups.map(group => group.radius + (people.length > 24 ? 62 : 48)));

  return groups.map(({ school, radius, spiral, members }, index) => {
    const center = centers[index];
    const nodes = members.map((person, i) => {
      const offset = spiral ? inSpiral(i) : onCircle(i, members.length, radius);
      return { person, x: center.x + offset.x, y: center.y + offset.y };
    });
    return { school, center, radius, nodes };
  });
}

export function DirectoryGraph({ locale, people, me }: { locale: Locale; people: PublicProfile[]; me?: PublicProfile }) {
  const p = t[locale];
  const [selectedId, setSelectedId] = useState<string | null>(me?.id ?? null);
  const [expanded, setExpanded] = useState(false); // lista completa de personas con intereses en común
  // Solo se pinta en el navegador, con los datos ya cargados.
  const [{ narrow, height }] = useState(() => {
    const narrow = matchMedia('(max-width: 760px)').matches;
    return { narrow, height: narrow ? Math.min(innerHeight * .6, 520) : 640 };
  });
  const groups = useMemo(() => layoutDirectory(people), [people]);
  const nodes = groups.flatMap(group => group.nodes);
  const selected = nodes.find(node => node.person.id === selectedId);
  const edges = selected ? nodes.flatMap(node => {
    if (node === selected) return [];
    const interests = sharedInterests(selected.person, node.person);
    return interests.length ? [{ ...node, interests }] : [];
  }).sort((a, b) => b.interests.length - a.interests.length) : [];
  const related = new Set(edges.map(edge => edge.person.id));
  const left = Math.min(...groups.map(({ center, radius }) => center.x - labelWidth(radius) / 2 - 4));
  const right = Math.max(...groups.map(({ center, radius }) => center.x + labelWidth(radius) / 2 + 4));
  const top = Math.min(...groups.map(({ center, radius }) => center.y - radius - (people.length > 24 ? 84 : 60)));
  const bottom = Math.max(...groups.map(({ center, radius }) => center.y + radius + 32));

  // Zoom: el dibujo cambia de tamaño dentro de un marco con scroll nativo, que ya da arrastre táctil, inercia y teclado.
  const frame = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const [frameWidth, setFrameWidth] = useState(0); // 0 mientras el mapa está plegado
  const [zoom, setZoom] = useState<number | null>(null); // null: vista inicial
  const fit = frameWidth ? Math.min(frameWidth / (right - left), height / (bottom - top)) : 1;
  const initial = Math.min(fit, 1.3); // al empezar se ve el círculo entero
  const scale = zoom ?? initial;
  const far = scale < .7; // tan lejos que los círculos no se leen ni se pulsan bien
  // Punto del dibujo (x, y) que debe quedar en un punto de la pantalla (cx, cy) tras cambiar el zoom.
  const anchor = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  // El viaje a una escuela o persona se anima para no perder el sitio. Solo si se pide con ratón o dedo: el teclado, la rueda y el pellizco van al instante.
  const pointer = useRef(false), glide = useRef<DOMRect | null>(null), motion = useRef<Animation | null>(null);
  const depart = () => {
    glide.current = pointer.current && !matchMedia('(prefers-reduced-motion: reduce)').matches ? svg.current!.getBoundingClientRect() : null;
    motion.current?.cancel(); // lo que sigue mide el mapa en su sitio, no a medio camino
  };
  const settle = () => {
    if (!frame.current || !svg.current) return;
    const a = anchor.current, from = glide.current;
    anchor.current = glide.current = null;
    if (a) {
      const box = svg.current.getBoundingClientRect();
      frame.current.scrollLeft += box.left + a.x * scale - a.cx;
      frame.current.scrollTop += box.top + a.y * scale - a.cy;
    }
    if (!from) return;
    const to = svg.current.getBoundingClientRect();
    motion.current = svg.current.animate(
      [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: 250, easing: 'cubic-bezier(.77,0,.175,1)' });
  };
  const middle = () => {
    const box = frame.current!.getBoundingClientRect();
    return { cx: box.left + box.width / 2, cy: box.top + box.height / 2 };
  };
  const zoomTo = (next: number, at = middle()) => {
    motion.current?.cancel();
    const box = svg.current!.getBoundingClientRect();
    anchor.current = { x: (at.cx - box.left) / scale, y: (at.cy - box.top) / scale, ...at };
    setZoom(Math.min(2.5, Math.max(Math.min(fit, 1), next)));
  };
  const stepZoom = (by: number) => {
    depart();
    zoomTo(scale * by);
  };
  const centerOn = (point: Point) => {
    depart();
    anchor.current = { x: point.x - left, y: point.y - top, ...middle() };
    if (far) setZoom(1); else settle();
  };
  useLayoutEffect(settle, [zoom]);
  // Al cambiar los filtros se vuelve al círculo entero.
  useLayoutEffect(() => setZoom(null), [people]);
  const live = useRef({ zoomTo, scale });
  useLayoutEffect(() => { live.current = { zoomTo, scale }; });
  useEffect(() => {
    const el = frame.current!;
    const observer = new ResizeObserver(() => setFrameWidth(el.getBoundingClientRect().width));
    observer.observe(el);
    let start: { distance: number; scale: number } | null = null;
    const spread = ([a, b]: TouchList | Touch[]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const onTouchStart = (e: TouchEvent) => { start = e.touches.length === 2 ? { distance: spread(e.touches), scale: live.current.scale } : null; };
    const onTouchMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = e.touches;
      live.current.zoomTo(start.scale * spread(e.touches) / start.distance, { cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2 });
    };
    // Pellizco en el trackpad (o Ctrl + rueda). La rueda sola sigue haciendo scroll.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      live.current.zoomTo(live.current.scale * Math.exp(-e.deltaY / 100), { cx: e.clientX, cy: e.clientY });
    };
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('wheel', onWheel);
    };
  }, []);
  const dragged = useRef(0); // píxeles arrastrados con el ratón: si se ha movido, soltar no cuenta como clic

  const toggle = (id: string) => { setSelectedId(previous => previous === id ? null : id); setExpanded(false); };
  const show = (id: string) => {
    const node = nodes.find(({ person }) => person.id === id);
    setSelectedId(id);
    setExpanded(false);
    frame.current?.scrollIntoView({ block: 'nearest' });
    if (node) centerOn(node);
    document.getElementById(`dir-node-${id}`)?.focus({ preventScroll: true });
  };
  // Una sola parada de tabulador; dentro del mapa se cambia de persona con las flechas.
  const active = selected ?? nodes[0];
  const step = (from: number, by: number) => document.getElementById(`dir-node-${nodes[(from + by + nodes.length) % nodes.length].person.id}`)?.focus();
  const icon = (d: string) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={d} /></svg>;

  return <details id="mapa" className="dir-graph" open={!narrow}
    onPointerDownCapture={() => { pointer.current = true; }} onKeyDownCapture={() => { pointer.current = false; }}
    onKeyDown={e => { if (e.key === 'Escape') setSelectedId(null); }}>
    <summary>
      <h2>{p.title}</h2>
      <svg className="dir-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5l5 5 5-5" /></svg>
    </summary>
    <p id="dir-graph-hint" className="dir-muted">{p.hint}{fit < .7 && ` ${p.enter}`}</p>
    <div className="dir-graph-layout">
      <div className="dir-stage">
      <div ref={frame} className="dir-frame" style={{ height: Math.min(height, (bottom - top) * initial) }}
        onPointerDown={() => { dragged.current = 0; }}
        onPointerMove={e => {
          if (e.pointerType !== 'mouse' || e.buttons !== 1) return;
          dragged.current += Math.abs(e.movementX) + Math.abs(e.movementY);
          e.currentTarget.scrollBy(-e.movementX, -e.movementY);
        }}
        onClickCapture={e => { if (dragged.current > 6) e.stopPropagation(); dragged.current = 0; }}>
      <svg ref={svg} className="dir-map" viewBox={`${left} ${top} ${right - left} ${bottom - top}`} width={(right - left) * scale} height={(bottom - top) * scale}
        role="group" aria-label={p.title} aria-describedby="dir-graph-hint">
        <g aria-hidden="true">
          {groups.map(({ school, center, radius }) =>
            <circle className="dir-group" key={school} cx={center.x} cy={center.y} r={radius + 24} data-far={far || undefined} onClick={() => { if (far) centerOn(center); }} />
          )}
          {/* Con mucha gente, solo las líneas de las más afines: todas juntas tapan el mapa. */}
          {selected && edges.slice(0, 24).map(edge =>
            <line className="dir-edge" key={edge.person.id} x1={selected.x} y1={selected.y}
              x2={edge.x} y2={edge.y} strokeWidth={edge.interests.length + 1} />
          )}
          {/* Los nombres van después de las líneas para quedar siempre por encima. */}
          {groups.map(({ school, center, radius }) => {
            const label = school === 'other' ? SCHOOLS.other[locale] : school.toUpperCase();
            // Al alejar, la letra crece hasta donde deja el ancho del grupo para que se siga leyendo.
            const size = Math.max(15, Math.min(15 / scale, labelWidth(radius) / (label.length * .68), 44));
            return <text className="dir-school" key={school} x={center.x} y={center.y - radius - 34} fontSize={size}>{label}</text>;
          })}
        </g>
        {nodes.map((node, index) => {
          const { person, x, y } = node;
          return <g className="dir-node" id={`dir-node-${person.id}`} key={person.id} role="button" tabIndex={node === active ? 0 : -1}
            data-me={person.id === me?.id || undefined}
            aria-label={`${person.name}${person.id === me?.id ? ` (${p.you})` : ''}, ${schoolOf(person, locale)}`} aria-pressed={node === selected}
            data-dimmed={selected && node !== selected && !related.has(person.id) || undefined}
            transform={`translate(${x} ${y})`}
            onClick={() => far ? show(person.id) : toggle(person.id)} onKeyDown={e => {
              const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
              if (by) { e.preventDefault(); step(index, by); return; }
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              if (!e.repeat) toggle(person.id);
            }}>
            <circle r={22} />
            <text aria-hidden="true" y=".34em">{person.id === me?.id ? p.you : initialsOf(person.name)}</text>
          </g>;
        })}
      </svg>
      </div>
      <div className="dir-zoom">
        <button type="button" aria-label={p.zoomIn} title={p.zoomIn} disabled={scale >= 2.5} onClick={() => far && selected ? centerOn(selected) : stepZoom(1.5)}>{icon('M8 3v10M3 8h10')}</button>
        <button type="button" aria-label={p.zoomOut} title={p.zoomOut} disabled={scale <= Math.min(fit, 1)} onClick={() => stepZoom(1 / 1.5)}>{icon('M3 8h10')}</button>
        <button type="button" aria-label={p.all} title={p.all} disabled={zoom === null} onClick={() => { depart(); setZoom(null); }}>{icon('M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10')}</button>
        {me && people.includes(me) && <button type="button" aria-label={p.findMe} title={p.findMe} onClick={() => show(me.id)}>{p.you}</button>}
      </div>
      </div>
      <div className="dir-selection" aria-live="polite">
        <svg className="dir-x" viewBox="0 0 100 100" aria-hidden="true"><path d="M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z" /></svg>
        {!selected ? <p className="dir-muted">{p.nobody}</p> : <>
          <DirectoryCard person={selected.person} me={me} locale={locale} />
          <h3>{p.connections}</h3>
          {edges.length ? <ul className="dir-connections">
            {edges.slice(0, expanded ? undefined : 5).map(({ person, interests }) => <li key={person.id}>
              <button type="button" onClick={() => show(person.id)}>
                <span className="dir-initials" data-me={person.id === me?.id || undefined} aria-hidden="true">{person.id === me?.id ? p.you : initialsOf(person.name)}</span>
                <span><b>{person.name}</b><span className="dir-muted">{interests.map(interest => INTERESTS[interest][locale]).join(', ')}</span></span>
              </button>
            </li>)}
            {!expanded && edges.length > 5 && <li><button type="button" onClick={() => setExpanded(true)}><b>{p.more(edges.length - 5)}</b><svg className="dir-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5l5 5 5-5" /></svg></button></li>}
          </ul> : <p className="dir-muted">{p.none}</p>}
        </>}
      </div>
    </div>
  </details>;
}
