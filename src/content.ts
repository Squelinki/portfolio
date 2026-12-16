/**
 * ALL THE WEBSITE COPY NOW LIVES IN /content (one JSON file per section), edited with Pages CMS
 * (see .pages.yml and the README). This file only gives the JSON its TypeScript types, so the
 * components keep importing { hero, about, … } from '../content' as before.
 *
 * Tips for the copy: wrap words in *asterisks* to highlight them. Agenda times ("09:30") are a
 * design device: the site reads like an event programme. Media paths start with /media/ (files
 * in public/media) and go through media() from 'virtual:media'.
 */
import siteJson from '../content/site.json';
import navJson from '../content/nav.json';
import heroJson from '../content/hero.json';
import tickerJson from '../content/ticker.json';
import aboutJson from '../content/about.json';
import tracksJson from '../content/tracks.json';
import principlesJson from '../content/principles.json';
import eventsJson from '../content/events.json';
import galleryJson from '../content/gallery.json';
import experienceJson from '../content/experience.json';
import reviewsJson from '../content/reviews.json';
import educationJson from '../content/education.json';
import skillsJson from '../content/skills.json';
import offstageJson from '../content/offstage.json';
import contactJson from '../content/contact.json';
import footerJson from '../content/footer.json';
import badgeJson from '../content/badge.json';

/** Card colours, from my CV palette: blue, coral, periwinkle (ice), navy (ink), violet, white (paper). */
export type Tone = 'blue' | 'coral' | 'ice' | 'ink' | 'violet' | 'paper';

export interface Slot {
  /** Time shown in the agenda chip, e.g. "09:30". */
  time: string;
  /** Session name shown next to the time, e.g. "Opening keynote". */
  label: string;
}

export interface Link {
  label: string;
  href: string;
}

export interface Seo {
  title: string;
  description: string;
  /** Picture shown when the site is shared (1200 × 630). */
  image: string;
  imageAlt: string;
  /** false: search engines are asked not to index the site. */
  indexing: boolean;
  googleVerification?: string;
  bingVerification?: string;
}

export interface Site {
  name: string;
  firstName: string;
  lastName: string;
  initials: string;
  role: string;
  company: string;
  city: string;
  timeZone: string;
  email: string;
  linkedin: string;
  linkedinLabel: string;
  /** Photo printed on the 3D badge. */
  portrait: string;
  seo: Seo;
}

export interface NavItem {
  label: string;
  href: string;
  time: string;
}

/** A piece of featured work, shown as a ticket in the "Selected work" section. */
export interface EventTicket {
  name: string;
  org: string;
  venue: string;
  date: string;
  /** Kind of work, printed at the top of the ticket (e.g. "Email marketing"). */
  track: string;
  summary: string;
  role: string;
  points: string[];
  stamp: string;
  tone: Tone;
}

export interface TourStop {
  period: string;
  city: string;
  org: string;
  role: string;
  points: string[];
  current?: boolean;
  /** Optional link shown under the points (e.g. to another part of the page). */
  link?: Link;
}

/** An earlier, shorter job, shown as a small card under the tour ("Opening acts"). */
export interface OpeningAct {
  period: string;
  org: string;
  role: string;
  text: string;
}

/** A recommendation, quoted from my LinkedIn profile. Wrap words in *asterisks* to highlight them. */
export interface Review {
  quote: string;
  /** The original text, when the quote is a translation. */
  original?: string;
  /** Language of the original text (e.g. "fr"). */
  originalLang?: string;
  name: string;
  initials: string;
  role: string;
  context: string;
  date: string;
  tone: Tone;
}

export interface Language {
  name: string;
  level: string;
  detail?: string;
  /** Fader position, from 0 to 100. */
  fader: number;
}

export type OffStageIcon = 'theatre' | 'tennis' | 'chess' | 'travel';

export type TrackIcon = 'mail' | 'web' | 'social' | 'stage' | 'chart' | 'chip';

/** One of the six "tracks" of the programme: what I work on. */
export interface Track {
  title: string;
  text: string;
  /** Tools or skills shown as small tags. */
  tags: string[];
  tone: Tone;
  icon: TrackIcon;
}

export interface GalleryPhoto {
  /** Media path, e.g. /media/photos/samy-thiam-hosting-microsoft-booth-theatre.webp. */
  image: string;
  /** Short caption shown under the ring and in the enlarged view. */
  caption: string;
  /** Event and place, shown in small capitals. */
  event: string;
  /** Description for screen readers and search engines. */
  alt: string;
}

export interface Module {
  title: string;
  detail: string;
}

/** A course on the timetable, with an optional tag (tool or topic). */
export interface Course {
  title: string;
  tag?: string;
}

export interface CourseGroup {
  group: string;
  items: Course[];
}

export interface EarlierSchool {
  school: string;
  program: string;
  /** Kind of school or programme, printed on the pass (e.g. "Engineering school"). */
  kind: string;
  detail: string;
  /** Gives the pass the blueprint look of the engineering school. */
  engineering?: boolean;
}

export interface Clip {
  cue: string;
  label: string;
  meta?: string;
  tag?: string;
  alt: string;
  /** Media paths of the clip (MP4, played muted; the France Bleu one can be heard) and of its still image. */
  video: string;
  poster: string;
}

export const site = siteJson as Site;

export const hero = heroJson as {
  slot: Slot;
  greetings: { lang: string; text: string }[];
  intro: string;
  primaryCta: Link;
  secondaryCta: Link;
  hint: string;
  hintTouch: string;
  flipHint: string;
  flipHintTouch: string;
  badgeLabel: string;
};

export const ticker = tickerJson as { label: string; items: string[] };

export const about = aboutJson as {
  slot: Slot;
  title: string;
  statement: string;
  paragraphs: string[];
  facts: { label: string; value: string }[];
  /** Portrait shown under the title (a real image Google can tie to the name). */
  portrait: { show: boolean; alt: string };
  boardTitle: string;
  stats: { value: string; label: string }[];
};

export const tracks = tracksJson as { slot: Slot; title: string; intro: string; label: string; items: Track[] };

export const principles = principlesJson as { slot: Slot; title: string; items: { title: string; text: string }[] };

export const events = eventsJson as {
  slot: Slot;
  title: string;
  hintDesktop: string;
  hintTouch: string;
  roleLabel: string;
  admit: string;
  viewportLabel: string;
  outroKicker: string;
  outroTitle: string;
  outroCta: string;
  items: EventTicket[];
};

export const gallery = galleryJson as {
  slot: Slot;
  title: string;
  intro: string;
  hint: string;
  hintTouch: string;
  prev: string;
  next: string;
  pause: string;
  play: string;
  pauseLabel: string;
  playLabel: string;
  open: string;
  close: string;
  counter: string;
  items: GalleryPhoto[];
};

export const experience = experienceJson as {
  slot: Slot;
  title: string;
  hint: string;
  nowLabel: string;
  stops: TourStop[];
  openersTitle: string;
  openersNote: string;
  openers: OpeningAct[];
};

export const reviews = reviewsJson as {
  /** false hides the whole section (e.g. while waiting for the recommenders' go-ahead). */
  show: boolean;
  slot: Slot;
  title: string;
  intro: string;
  label: string;
  translated: string;
  showOriginal: string;
  showTranslation: string;
  more: string;
  moreHref: string;
  items: Review[];
};

export const education = educationJson as {
  slot: Slot;
  title: string;
  intro: string;
  degree: {
    school: string;
    campus: string;
    kicker: string;
    /** Text that turns around the seal on the brochure cover. */
    seal: string;
    degrees: { name: string; note: string }[];
    toolsTitle: string;
    tools: string[];
    timetableTitle: string;
    timetable: CourseGroup[];
    labsTitle: string;
    labs: Module[];
  };
  earlierTitle: string;
  earlier: EarlierSchool[];
};

export const skills = skillsJson as {
  slot: Slot;
  title: string;
  setlistTitle: string;
  setlist: string[];
  caseTitle: string;
  caseHint: string;
  caseHintTouch: string;
  tools: string[];
  certsTitle: string;
  certsNote: string;
  certs: { name: string; detail: string; tone: Tone }[];
  langTitle: string;
  langNote: string;
  languages: Language[];
};

export const offstage = offstageJson as {
  slot: Slot;
  title: string;
  /** Backstage reel: two short clips from Les Francofolies, played muted; the visitor can turn on the
   *  sound of the France Bleu clip (the stage clip has none). */
  reel: {
    /** false hides the reel (and the link to it from the tour). */
    show: boolean;
    kicker: string;
    title: string;
    text: string;
    clips: { stage: Clip; radio: Clip };
    onAir: string;
    band: string;
    play: string;
    pause: string;
    /** Sound button of the France Bleu clip, while muted and while the sound plays. */
    soundOn: string;
    soundOff: string;
  };
  items: { title: string; text: string; icon: OffStageIcon }[];
};

export const contact = contactJson as {
  slot: Slot;
  lines: string[];
  text: string;
  email: string;
  copy: string;
  copied: string;
  linkedin: string;
  ticket: { admit: string; title: string; where: string; dress: string; number: string };
};

export const footer = footerJson as { thanks: string; credits?: string; backToTop: string };

/** Text printed on the 3D badge (front and back). */
export const badge = badgeJson as {
  pass: string;
  city: string;
  number: string;
  back: { scan: string; found: string; programme: string; slots: Slot[] };
};

/** Anchors of the parts that can be hidden from the CMS (Reviews, Francofolies reel). */
const hiddenAnchors = new Set<string>([
  ...(reviews.show === false ? ['#reviews'] : []),
  ...(offstage.reel.show === false ? ['#reel'] : []),
]);

/** false for a link to a part hidden from the CMS. */
export const isVisibleAnchor = (href: string) => !hiddenAnchors.has(href);

export const nav = (navJson.items as NavItem[]).filter((item) => isVisibleAnchor(item.href));
