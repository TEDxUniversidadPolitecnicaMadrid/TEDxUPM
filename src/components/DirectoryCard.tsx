import { INTERESTS, ROLE_LABELS, SCHOOLS, type PublicProfile } from '../data/directory';
import { href, type Locale } from '../data/event';
import { speakers } from '../data/final';

const t = {
  es: { talk: 'Ver página de ponente' },
  en: { talk: 'View speaker page' },
};

export function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? '').join('').toUpperCase();
}

export function schoolOf(person: PublicProfile, locale: Locale) {
  return person.school === 'other' && person.affiliation ? person.affiliation : SCHOOLS[person.school][locale];
}

export function DirectoryCard({ person, locale }: { person: PublicProfile; locale: Locale }) {
  const talk = speakers.find(speaker => speaker.slug === person.talkSlug);
  return <article className="dir-profile" id={talk && `charla-${talk.slug}`} tabIndex={talk && -1}>
    <div className="dir-profile-head">
      <span className="dir-initials" aria-hidden="true">{initialsOf(person.name)}</span>
      <div>
        <h3>{person.name}</h3>
        {person.roleLabel && <p className="dir-muted">{ROLE_LABELS[person.roleLabel][locale]}</p>}
      </div>
    </div>
    <div>
      <p className="dir-muted">{schoolOf(person, locale)}</p>
      <p>{[person.occupation, person.company].filter(Boolean).join(' · ')}</p>
    </div>
    <ul className="dir-tags" role="list">
      {person.interests.map(interest => <li key={interest}>{INTERESTS[interest][locale]}</li>)}
    </ul>
    {person.bio && <p className="dir-bio">{person.bio}</p>}
    {talk && <a className="ac-link" href={`${href(locale, 'preview')}ponentes/${talk.slug}/`}>{t[locale].talk}</a>}
  </article>;
}
