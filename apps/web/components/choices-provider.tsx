'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Choices } from '../lib/i18n/choices';
import { getTranslator } from '../lib/i18n/translate';

const ChoicesContext = createContext<Choices | null>(null);

export function ChoicesProvider({ value, children }: { value: Choices; children: ReactNode }) {
  return <ChoicesContext.Provider value={value}>{children}</ChoicesContext.Provider>;
}

/** The visitor's language and country. */
export function useChoices(): Choices {
  const choices = useContext(ChoicesContext);
  if (!choices) {
    throw new Error('useChoices needs a ChoicesProvider above it');
  }
  return choices;
}

export const useText = () => getTranslator(useChoices().language);
