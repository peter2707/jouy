'use client';

import { useEffect, useState } from 'react';
import { categoryName } from '../lib/i18n/translate';
import { useCategories } from '../lib/use-categories';
import { CategoryIcon } from './category-icon';
import { useText } from './choices-provider';

export interface Filters {
  /** A category slug. */
  category?: string;
  words: string;
}

const TYPING_PAUSE_MS = 400;

/** Narrows the list of tasks by words and category. */
export function TaskSearch(props: { filters: Filters; onChange: (filters: Filters) => void }) {
  const { filters, onChange } = props;
  const { t, language } = useText();
  const { categories } = useCategories();
  const [typed, setTyped] = useState(filters.words);

  // Waits for a pause in the typing, instead of searching after every letter.
  useEffect(() => {
    const words = typed.trim();
    if (words === filters.words) {
      return;
    }
    const timer = setTimeout(() => onChange({ ...filters, words }), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed, filters, onChange]);

  return (
    <div role="search" className="stack">
      <div className="field">
        <label htmlFor="words">{t('Search tasks')}</label>
        <input
          id="words"
          type="search"
          maxLength={100}
          enterKeyHint="search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>
      <div className="chips" role="group" aria-label={t('Category')}>
        <button
          type="button"
          className="chip"
          aria-pressed={!filters.category}
          onClick={() => onChange({ words: typed.trim() })}
        >
          {t('All')}
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            className="chip"
            aria-pressed={filters.category === category.slug}
            onClick={() => onChange({ words: typed.trim(), category: category.slug })}
          >
            <CategoryIcon slug={category.slug} /> {categoryName(category, language)}
          </button>
        ))}
      </div>
    </div>
  );
}
