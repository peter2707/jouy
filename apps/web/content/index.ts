import { about, contact } from './about';
import { cookies } from './cookies';
import { help } from './help';
import { privacy, terms } from './legal';
import { safety } from './safety';
import { sponsors, workWithUs } from './together';
import type { Translated } from './types';

/** Pages of plain text, by address. The footer links to them in this order. */
export const INFO_PAGES = {
  help,
  safety,
  about,
  contact,
  'work-with-us': workWithUs,
  sponsors,
  privacy,
  cookies,
  terms,
} satisfies Record<string, Translated>;

export type InfoPageName = keyof typeof INFO_PAGES;
