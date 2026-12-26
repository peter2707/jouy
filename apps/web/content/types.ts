import type { Language } from '@jouy/shared';

export interface Section {
  heading: string;
  /** Each one is a paragraph. */
  text?: string[];
  list?: string[];
  links?: { label: string; url: string }[];
}

export interface InfoPage {
  title: string;
  intro: string;
  sections: Section[];
  /** Questions fold open, so a long page stays easy to scan. */
  questions?: { question: string; answer: string }[];
  /** The subject of an email to us. With it, the page ends with a way to write. */
  contactSubject?: string;
}

export type Translated = Record<Language, InfoPage>;
