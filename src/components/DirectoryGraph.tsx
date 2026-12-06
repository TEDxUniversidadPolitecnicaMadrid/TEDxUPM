import { useState } from 'react';
import { INTERESTS, SCHOOLS, type PublicProfile, type School } from '../data/directory';
import type { Locale } from '../data/event';
import { DirectoryCard, initialsOf, schoolOf } from './DirectoryCard';

const t = {
  es: {
    title: 'Grafo por escuela',
    hint: 'Selecciona a alguien para ver con quién comparte intereses. Pulsa Escape para quitar la selección.',
    connections: 'Intereses en común',
    none: 'No comparte intereses con las personas de esta vista.',
  },
  en: {
    title: 'Network by school',
    hint: 'Select someone to see who shares their interests. Press Escape to clear the selection.',
    connections: 'Shared interests',
    none: 'They share no interests with anyone in this view.',
  },
};

export function sharedInterests(a: PublicProfile, b: PublicProfile) {
  return a.interests.filter(interest => b.interests.includes(interest));
}

type Point = { x: number; y: number };

function onCircle(index: number, count: number, radius: number): Point {
  const angle = 2 * Math.PI * index / count - Math.PI / 2;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

export function layoutDirectory(people: PublicProfile[]) {
  const schools: Partial<Record<School, PublicProfile[]>> = {};
  for (const person of people) (schools[person.school] ??= []).push(person);
  const groups = (Object.keys(SCHOOLS) as School[]).flatMap(school => {
    const members = schools[school];
    if (!members) return [];
    const radius = members.length === 1 ? 0 : Math.max(30, 21 / Math.sin(Math.PI / members.length));
    return [{ school, radius, members: members.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) }];
  });
  const groupExtent = Math.max(0, ...groups.map(group => group.radius)) + 48;
  const outerRadius = groups.length < 2 ? 0 : groupExtent / Math.sin(Math.PI / groups.length);

  return groups.map(({ school, radius, members }, index) => {
    const center = onCircle(index, groups.length, outerRadius);
    const nodes = members.map((person, i) => {
      const offset = onCircle(i, members.length, radius);
      return { person, x: center.x + offset.x, y: center.y + offset.y };
    });
    return { school, center, radius, nodes };
  });
}

export function DirectoryGraph({ locale, people }: { locale: Locale; people: PublicProfile[] }) {
  const p = t[locale];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const groups = layoutDirectory(people);
  const nodes = groups.flatMap(group => group.nodes);
  const selected = nodes.find(node => node.person.id === selectedId);
  const edges = selected ? nodes.flatMap(node => {
    if (node === selected) return [];
    const interests = sharedInterests(selected.person, node.person);
    return interests.length ? [{ ...node, interests }] : [];
  }) : [];
  const related = new Set(edges.map(edge => edge.person.id));
  const left = Math.min(...groups.map(({ center, radius }) => center.x - radius - 64));
  const right = Math.max(...groups.map(({ center, radius }) => center.x + radius + 64));
  const top = Math.min(...groups.map(({ center, radius }) => center.y - radius - 60));
  const bottom = Math.max(...groups.map(({ center, radius }) => center.y + radius + 32));
  const toggle = (id: string) => setSelectedId(previous => previous === id ? null : id);

  return <section className="dir-graph" aria-labelledby="dir-graph-title"
    onKeyDown={e => { if (e.key === 'Escape') setSelectedId(null); }}>
    <h2 id="dir-graph-title">{p.title}</h2>
    <p id="dir-graph-hint" className="dir-muted">{p.hint}</p>
    <div className="dir-graph-layout">
      <svg className="dir-map" viewBox={`${left} ${top} ${right - left} ${bottom - top}`}
        role="group" aria-labelledby="dir-graph-title" aria-describedby="dir-graph-hint">
        <g aria-hidden="true">
          {groups.map(({ school, center, radius }) =>
            <g key={school}>
              <circle className="dir-group" cx={center.x} cy={center.y} r={radius + 24} />
              <text className="dir-school" x={center.x} y={center.y - radius - 34}>{school === 'other' ? SCHOOLS.other[locale] : school.toUpperCase()}</text>
            </g>
          )}
          {selected && edges.map(edge =>
            <line className="dir-edge" key={edge.person.id} x1={selected.x} y1={selected.y}
              x2={edge.x} y2={edge.y} strokeWidth={edge.interests.length + 1} />
          )}
        </g>
        {nodes.map(node => {
          const { person, x, y } = node;
          return <g className="dir-node" key={person.id} role="button" tabIndex={0}
            aria-label={`${person.name}, ${schoolOf(person, locale)}`} aria-pressed={node === selected}
            data-dimmed={selected && node !== selected && !related.has(person.id) || undefined}
            transform={`translate(${x} ${y})`}
            onClick={() => toggle(person.id)} onKeyDown={e => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              if (!e.repeat) toggle(person.id);
            }}>
            <circle r={20} />
            <text aria-hidden="true" y=".34em">{initialsOf(person.name)}</text>
          </g>;
        })}
      </svg>
      <div className={selected ? 'dir-selection' : undefined} aria-live="polite">
        {selected && <>
          <DirectoryCard person={selected.person} locale={locale} />
          <h3>{p.connections}</h3>
          {edges.length ? <ul className="dir-connections">
            {edges.map(({ person, interests }) => <li key={person.id}>
              <strong>{person.name}</strong>
              <p className="dir-muted">{interests.map(interest => INTERESTS[interest][locale]).join(' · ')}</p>
            </li>)}
          </ul> : <p className="dir-muted">{p.none}</p>}
        </>}
      </div>
    </div>
  </section>;
}
