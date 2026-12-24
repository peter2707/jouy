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

export function TaskForm() {
  const { status, signIn, callApi } = useAuth();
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
        <p>Sign in to post a task. You&apos;ll come straight back here.</p>
        <button type="button" onClick={signIn}>
          Sign in or sign up
        </button>
      </>
    );
  }
  if (status === 'not-configured') {
    return <p>Posting opens once sign-in is set up.</p>;
  }
  if (status === 'error') {
    return <p>We couldn&apos;t load your account. Try again from the top of the page.</p>;
  }
  if (status !== 'ready') {
    return <p>Loading…</p>;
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
      <Field label="Title" name="title" error={errors.title}>
        <input id="title" name="title" maxLength={100} style={fullWidth} />
      </Field>
      <Field label="Description" name="description" error={errors.description}>
        <textarea id="description" name="description" rows={5} maxLength={2000} style={fullWidth} />
      </Field>
      <Field label="Category" name="categoryId" error={errors.categoryId}>
        <select id="categoryId" name="categoryId" defaultValue="" style={fullWidth}>
          <option value="" disabled>
            Choose a category
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.nameEn} / {category.nameKm}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Budget" name="budget" error={errors.budgetAmount}>
        <input id="budget" name="budget" inputMode="decimal" style={fullWidth} />
      </Field>
      <Field label="Currency" name="currency" error={errors.currency}>
        <select id="currency" name="currency" defaultValue="USD" style={fullWidth}>
          <option value="USD">US dollars ($)</option>
          <option value="KHR">Riel (៛)</option>
        </select>
      </Field>
      <Field
        label="Area"
        name="addressText"
        hint="Everyone can see this, so leave out the house number."
        error={errors.addressText}
      >
        <input id="addressText" name="addressText" maxLength={200} style={fullWidth} />
      </Field>
      <fieldset style={{ display: 'grid', gap: 12 }}>
        <legend>Location</legend>
        <span>Other people see it only to about 1 km.</span>
        <button type="button" onClick={fillMyLocation}>
          Use my location
        </button>
        <Field label="Latitude" name="latitude" error={errors.latitude}>
          <input id="latitude" name="latitude" inputMode="decimal" style={fullWidth} />
        </Field>
        <Field label="Longitude" name="longitude" error={errors.longitude}>
          <input id="longitude" name="longitude" inputMode="decimal" style={fullWidth} />
        </Field>
      </fieldset>
      <Field label="Due date (optional)" name="dueDate" error={errors.dueDate}>
        <input id="dueDate" name="dueDate" type="date" style={fullWidth} />
      </Field>
      <p>You can add photos after posting.</p>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" disabled={saving}>
        {saving ? 'Posting…' : 'Post task'}
      </button>
    </form>
  );
}
