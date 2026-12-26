import type { Category } from '@jouy/shared';
import { useEffect, useState } from 'react';
import { apiUrl } from './auth-config';

export function useCategories(): { categories: Category[]; failed: boolean } {
  const [categories, setCategories] = useState<Category[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      const response = await fetch(`${apiUrl}/categories`);
      if (!response.ok) {
        throw new Error(`GET /categories returned ${response.status}`);
      }
      setCategories((await response.json()) as Category[]);
    };
    load().catch((error: unknown) => {
      console.error(error);
      setFailed(true);
    });
  }, []);

  return { categories, failed };
}
