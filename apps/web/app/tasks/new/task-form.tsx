'use client';

import {
  createTaskSchema,
  parseMoney,
  type Category,
  type Currency,
  type TaskDetail,
} from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../../../components/auth-provider';
import { useText } from '../../../components/choices-provider';
import { Field, fullWidth } from '../../../components/field';
import { FieldError } from '../../../components/field-error';
import { apiUrl } from '../../../lib/auth-config';
import { getBrowserLocation } from '../../../lib/browser-location';
import {
  moneyHint,
  toErrors,
  toProblems,
  type FieldProblem,
  type FormErrors,
} from '../../../lib/form-errors';
import { categoryName } from '../../../lib/i18n/translate';

export function TaskForm() {
  const { status, signIn, callApi } = useAuth();
  const { t, language } = useText();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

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
      setErrors({ form: "We couldn't load the categories. Please refresh the page." });
    });
  }, []);

  if (status === 'signed-out') {
    return (
      <>
        <p>{t("Sign in to post a task. You'll come straight back here.")}</p>
        <button type="button" onClick={signIn}>
          {t('Sign in or sign up')}
        </button>
      </>
    );
  }
  if (status === 'not-configured') {
    return <p>{t('Posting opens once sign-in is set up.')}</p>;
  }
  if (status === 'error') {
    return <p>{t("We couldn't load your account. Try again from the top of the page.")}</p>;
  }
  if (status !== 'ready') {
    return <p>{t('Loading…')}</p>;
  }

  async function fillMyLocation() {
    try {
      const { latitude, longitude } = await getBrowserLocation();
      const fields = form.current?.elements;
      (fields?.namedItem('latitude') as HTMLInputElement).value = latitude.toFixed(5);
      (fields?.namedItem('longitude') as HTMLInputElement).value = longitude.toFixed(5);
      setErrors((old) => ({ ...old, latitude: undefined, longitude: undefined }));
    } catch (error) {
      console.error(error);
      setErrors((old) => ({ ...old, latitude: "We couldn't get your location. Type it instead." }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const currency = values.currency as Currency;
    const budgetAmount = parseMoney(values.budget, currency);
    const toNumber = (text: string) => (text.trim() ? Number(text) : undefined);
    const input = createTaskSchema.safeParse({
      ...values,
      budgetAmount,
      latitude: toNumber(values.latitude),
      longitude: toNumber(values.longitude),
      dueDate: values.dueDate || undefined,
    });
    if (!input.success) {
      const found = toErrors(toProblems(input.error.issues));
      if (budgetAmount === null) {
        found.budgetAmount = moneyHint(currency);
      }
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const response = await callApi('/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (response.status === 400) {
        const { errors: found } = (await response.json()) as { errors?: FieldProblem[] };
        setErrors(found?.length ? toErrors(found) : { form: 'Please check the form.' });
        setSaving(false);
        return;
      }
      if (!response.ok) {
        throw new Error(`POST /tasks returned ${response.status}`);
      }
      const task = (await response.json()) as TaskDetail;
      router.push(`/tasks/${task.id}`);
    } catch (error) {
      console.error(error);
      setErrors({ form: "We couldn't post your task. Please try again." });
      setSaving(false);
    }
  }

  return (
    <form
      ref={form}
      onSubmit={submit}
      noValidate
      style={{ display: 'grid', gap: 16, maxWidth: 480 }}
    >
      <Field label={t('Title')} name="title" error={errors.title}>
        <input id="title" name="title" maxLength={100} style={fullWidth} />
      </Field>
      <Field label={t('Description')} name="description" error={errors.description}>
        <textarea id="description" name="description" rows={5} maxLength={2000} style={fullWidth} />
      </Field>
      <Field label={t('Category')} name="categoryId" error={errors.categoryId}>
        <select id="categoryId" name="categoryId" defaultValue="" style={fullWidth}>
          <option value="" disabled>
            {t('Choose a category')}
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryName(category, language)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('Budget')} name="budget" error={errors.budgetAmount}>
        <input id="budget" name="budget" inputMode="decimal" style={fullWidth} />
      </Field>
      <Field label={t('Currency')} name="currency" error={errors.currency}>
        <select id="currency" name="currency" defaultValue="USD" style={fullWidth}>
          <option value="USD">{t('US dollars ($)')}</option>
          <option value="KHR">{t('Riel (៛)')}</option>
        </select>
      </Field>
      <Field
        label={t('Area')}
        name="addressText"
        hint={t('Everyone can see this, so leave out the house number.')}
        error={errors.addressText}
      >
        <input id="addressText" name="addressText" maxLength={200} style={fullWidth} />
      </Field>
      <fieldset style={{ display: 'grid', gap: 12 }}>
        <legend>{t('Location')}</legend>
        <span>{t('Other people see it only to about 1 km.')}</span>
        <button type="button" onClick={fillMyLocation}>
          {t('Use my location')}
        </button>
        <Field label={t('Latitude')} name="latitude" error={errors.latitude}>
          <input id="latitude" name="latitude" inputMode="decimal" style={fullWidth} />
        </Field>
        <Field label={t('Longitude')} name="longitude" error={errors.longitude}>
          <input id="longitude" name="longitude" inputMode="decimal" style={fullWidth} />
        </Field>
      </fieldset>
      <Field label={t('Due date (optional)')} name="dueDate" error={errors.dueDate}>
        <input id="dueDate" name="dueDate" type="date" style={fullWidth} />
      </Field>
      <p>{t('You can add photos after posting.')}</p>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" disabled={saving}>
        {saving ? t('Posting…') : t('Post task')}
      </button>
    </form>
  );
}
