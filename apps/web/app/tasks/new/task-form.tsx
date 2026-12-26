'use client';

import { createTaskSchema, parseMoney, type Currency, type TaskDetail } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../../../components/auth-provider';
import { useText } from '../../../components/choices-provider';
import { Field } from '../../../components/field';
import { FieldError } from '../../../components/field-error';
import { LocationPicker, toNumber } from '../../../components/location-picker';
import {
  moneyHint,
  toErrors,
  toProblems,
  type FieldProblem,
  type FormErrors,
} from '../../../lib/form-errors';
import { categoryName } from '../../../lib/i18n/translate';
import { useCategories } from '../../../lib/use-categories';

export function TaskForm() {
  const { callApi } = useAuth();
  const { t, language } = useText();
  const router = useRouter();
  const { categories, failed: categoriesFailed } = useCategories();
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const currency = values.currency as Currency;
    const budgetAmount = parseMoney(values.budget, currency);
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
    <form onSubmit={submit} noValidate className="stack">
      <Field label={t('Title')} name="title" error={errors.title}>
        <input id="title" name="title" maxLength={100} />
      </Field>
      <Field label={t('Description')} name="description" error={errors.description}>
        <textarea id="description" name="description" rows={5} maxLength={2000} />
      </Field>
      <Field label={t('Category')} name="categoryId" error={errors.categoryId}>
        <select id="categoryId" name="categoryId" defaultValue="">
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
      {categoriesFailed && (
        <p role="alert" className="problem">
          {t("We couldn't load the categories. Please refresh the page.")}
        </p>
      )}
      <div className="pair">
        <Field label={t('Budget')} name="budget" error={errors.budgetAmount}>
          <input id="budget" name="budget" inputMode="decimal" />
        </Field>
        <Field label={t('Currency')} name="currency" error={errors.currency}>
          <select id="currency" name="currency" defaultValue="USD">
            <option value="USD">{t('US dollars ($)')}</option>
            <option value="KHR">{t('Riel (៛)')}</option>
          </select>
        </Field>
      </div>
      <Field
        label={t('Area')}
        name="addressText"
        hint={t('Such as BKK1, Phnom Penh. Everyone can see this.')}
        error={errors.addressText}
      >
        <input id="addressText" name="addressText" maxLength={200} />
      </Field>
      <Field
        label={t('Address')}
        name="address"
        hint={t('House number, street and floor. Only the worker you accept can see it.')}
        error={errors.address}
      >
        <input id="address" name="address" maxLength={200} autoComplete="street-address" />
      </Field>
      <LocationPicker
        legend="Location"
        hint="Only the worker you accept sees the exact place."
        errors={errors}
      />
      <Field label={t('Due date (optional)')} name="dueDate" error={errors.dueDate}>
        <input id="dueDate" name="dueDate" type="date" />
      </Field>
      <p className="muted">{t('You can add photos after posting.')}</p>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" className="primary" disabled={saving}>
        {saving ? t('Posting…') : t('Post task')}
      </button>
    </form>
  );
}
