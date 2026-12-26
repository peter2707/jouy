'use client';

import {
  createTaskSchema,
  parseMoney,
  type Currency,
  type TaskDetail,
  toMoneyText,
  type TaskPlace,
} from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Field } from './field';
import { FieldError } from './field-error';
import { LocationPicker, toNumber } from './location-picker';
import {
  moneyHint,
  toErrors,
  toProblems,
  type FieldProblem,
  type FormErrors,
} from '../lib/form-errors';
import { categoryName } from '../lib/i18n/translate';
import { useCategories } from '../lib/use-categories';

/** Posts a new task, or changes the one it starts with. */
export function TaskForm({ start }: { start?: TaskDetail & TaskPlace }) {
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
      const response = await callApi(start ? `/tasks/${start.id}` : '/tasks', {
        method: start ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (response.status === 400) {
        const { errors: found } = (await response.json()) as { errors?: FieldProblem[] };
        setErrors(found?.length ? toErrors(found) : { form: 'Please check the form.' });
        setSaving(false);
        return;
      }
      if (response.status === 409) {
        setErrors({ form: ((await response.json()) as { message: string }).message });
        setSaving(false);
        return;
      }
      if (!response.ok) {
        throw new Error(`Saving the task returned ${response.status}`);
      }
      const task = (await response.json()) as TaskDetail;
      router.push(`/tasks/${task.id}`);
    } catch (error) {
      console.error(error);
      setErrors({
        form: start
          ? "We couldn't save your changes. Please try again."
          : "We couldn't post your task. Please try again.",
      });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <Field label={t('Title')} name="title" error={errors.title}>
        <input id="title" name="title" maxLength={100} defaultValue={start?.title} />
      </Field>
      <Field label={t('Description')} name="description" error={errors.description}>
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={2000}
          defaultValue={start?.description}
        />
      </Field>
      <Field label={t('Category')} name="categoryId" error={errors.categoryId}>
        {/* The key starts the list again once the categories arrive, so the right one is chosen. */}
        <select
          key={categories.length}
          id="categoryId"
          name="categoryId"
          defaultValue={categories.find(({ slug }) => slug === start?.category.slug)?.id ?? ''}
        >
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
          <input
            id="budget"
            name="budget"
            inputMode="decimal"
            defaultValue={start && toMoneyText(start.budgetAmount, start.currency)}
          />
        </Field>
        <Field label={t('Currency')} name="currency" error={errors.currency}>
          <select id="currency" name="currency" defaultValue={start?.currency ?? 'USD'}>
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
        <input
          id="addressText"
          name="addressText"
          maxLength={200}
          defaultValue={start?.addressText}
        />
      </Field>
      <Field
        label={t('Address')}
        name="address"
        hint={t('House number, street and floor. Only the worker you accept can see it.')}
        error={errors.address}
      >
        <input
          id="address"
          name="address"
          maxLength={200}
          autoComplete="street-address"
          defaultValue={start?.address ?? undefined}
        />
      </Field>
      <LocationPicker
        legend="Location"
        hint="Only the worker you accept sees the exact place."
        errors={errors}
        start={start}
      />
      <Field label={t('Due date (optional)')} name="dueDate" error={errors.dueDate}>
        <input id="dueDate" name="dueDate" type="date" defaultValue={start?.dueDate ?? undefined} />
      </Field>
      {!start && <p className="muted">{t('You can add photos after posting.')}</p>}
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" className="primary" disabled={saving}>
        {start
          ? saving
            ? t('Saving…')
            : t('Save changes')
          : saving
            ? t('Posting…')
            : t('Post task')}
      </button>
    </form>
  );
}
