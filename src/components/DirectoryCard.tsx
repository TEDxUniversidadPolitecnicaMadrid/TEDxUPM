import { INTERESTS, ROLE_LABELS, SCHOOLS, type PublicProfile } from '../data/directory';
import { href, type Locale } from '../data/event';
import { speakers } from '../data/final';

const t = {
  es: { talk: 'Ver página de ponente', you: 'Tú', shared: 'en común contigo', more: 'Leer más', less: 'Leer menos' },
  en: { talk: 'View speaker page', you: 'You', shared: 'shared with you', more: 'Read more', less: 'Read less' },
};

export function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? '').join('').toUpperCase();
}

export function schoolOf(person: PublicProfile, locale: Locale) {
  return person.school === 'other' && person.affiliation ? person.affiliation : SCHOOLS[person.school][locale];
}

export function DirectoryCard({ person, me, locale }: { person: PublicProfile; me?: PublicProfile; locale: Locale }) {
  const p = t[locale];
  const shared = me && me.id !== person.id ? person.interests.filter(interest => me.interests.includes(interest)) : [];
  const isMe = person.id === me?.id;
  const talk = speakers.find(speaker => speaker.slug === person.talkSlug);
  return <article className="dir-profile" id={talk && `charla-${talk.slug}`} tabIndex={talk && -1}>
    <div className="dir-profile-head">
      <div>
        <h3>{person.name}{isMe && <span className="sr-only"> ({p.you})</span>}</h3>
        <p>{[person.occupation, person.company].filter(Boolean).join(', ')}</p>
        <p className="dir-school-name">{schoolOf(person, locale)}</p>
        {person.roleLabel && <p className="dir-label">{ROLE_LABELS[person.roleLabel][locale]}</p>}
      </div>
      {/* El mismo círculo que en el mapa. */}
      <span className="dir-initials" data-me={isMe || undefined} aria-hidden="true">{isMe ? p.you : initialsOf(person.name)}</span>
    </div>
    {person.bio && (person.bio.length <= 140 ? <p className="dir-bio">{person.bio}</p> :
      <details className="dir-bio"><summary><span>{person.bio}</span><b className="dir-more">{p.more}</b><b className="dir-less">{p.less}</b></summary></details>)}
    <ul className="dir-tags" role="list">
      {[...shared, ...person.interests.filter(interest => !shared.includes(interest))].map(interest =>
        <li key={interest} data-shared={shared.includes(interest) || undefined}>{INTERESTS[interest][locale]}{shared.includes(interest) && <span className="sr-only"> ({p.shared})</span>}</li>)}
    </ul>
    {talk && <a className="wf-line" href={`${href(locale, 'preview')}ponentes/${talk.slug}/`}>{p.talk}</a>}
  </article>;
}
