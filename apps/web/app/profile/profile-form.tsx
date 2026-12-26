'use client';

import {
  MAX_RADIUS_KM,
  travelsAnywhere,
  workerProfileSchema,
  type WorkerProfile,
} from '@jouy/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../../components/auth-provider';
import { CategoryIcon } from '../../components/category-icon';
import { useText } from '../../components/choices-provider';
import { Field } from '../../components/field';
import { FieldError } from '../../components/field-error';
import { LocationPicker, toNumber } from '../../components/location-picker';
import { toErrors, toProblems, type FieldProblem, type FormErrors } from '../../lib/form-errors';
import { categoryName } from '../../lib/i18n/translate';
import { useCategories } from '../../lib/use-categories';
import { useWorkerProfile } from '../../lib/use-worker-profile';

const DISTANCES = [2, 5, 10, 20, MAX_RADIUS_KM];

export function ProfileForm() {
  const { profile: account } = useAuth();
  const { t } = useText();
  const { profile, failed } = useWorkerProfile();

  if (account?.role === 'poster') {
    return (
      <>
        <p className="panel">
          {t('This page is for workers. To do tasks too, change how you use Jouy.')}
        </p>
        <Link href="/account" className="button">
          {t('Your account')}
        </Link>
      </>
    );
  }
  if (failed) {
    return (
      <p role="alert" className="problem">
        {t("We couldn't load your profile. Please refresh the page.")}
      </p>
    );
  }
  // The fields take their starting values once, so wait until we know them.
  return profile === undefined ? <p>{t('Loading…')}</p> : <Fields start={profile} />;
}

function Fields({ start }: { start: WorkerProfile | null }) {
  const { callApi } = useAuth();
  const router = useRouter();
  const { t, language } = useText();
  const { categories, failed: categoriesFailed } = useCategories();
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = workerProfileSchema.safeParse({
      skills: data.getAll('skills'),
      bio: data.get('bio'),
      latitude: toNumber(String(data.get('latitude'))),
      longitude: toNumber(String(data.get('longitude'))),
      serviceRadiusKm: Number(data.get('serviceRadiusKm')),
    });
    if (!input.success) {
      setErrors(toErrors(toProblems(input.error.issues)));
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const response = await callApi('/me/worker-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (response.status === 400) {
        const { errors: found } = (await response.json()) as { errors?: FieldProblem[] };
        setErrors(found?.length ? toErrors(found) : { form: 'Please check the form.' });
      } else if (!response.ok) {
        throw new Error(`PUT /me/worker-profile returned ${response.status}`);
      } else {
        router.push('/?saved=profile');
        return; // keeps the button off until the page changes
      }
    } catch (error) {
      console.error(error);
      setErrors({ form: "We couldn't save your profile. Please try again." });
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <p className="muted">{t('People see this when you make an offer.')}</p>
      <fieldset aria-describedby="skills-error">
        <legend>{t('What can you do?')}</legend>
        {categoriesFailed && (
          <p role="alert" className="problem">
            {t("We couldn't load the categories. Please refresh the page.")}
          </p>
        )}
        {categories.map((category) => (
          <label key={category.id} className="choice">
            <input
              type="checkbox"
              name="skills"
              value={category.slug}
              defaultChecked={start?.skills.includes(category.slug)}
            />
            <CategoryIcon slug={category.slug} /> {categoryName(category, language)}
          </label>
        ))}
        <FieldError id="skills-error" message={errors.skills} />
      </fieldset>
      <Field
        label={t('About you (optional)')}
        name="bio"
        hint={t('Your experience, tools and when you are free. Leave out your phone number.')}
        error={errors.bio}
      >
        <textarea id="bio" name="bio" rows={4} maxLength={500} defaultValue={start?.bio} />
      </Field>
      <LocationPicker
        legend="Where do you work?"
        hint="Nobody else sees this place. We keep it only to about 1 km."
        errors={errors}
        start={start ?? undefined}
      />
      <Field
        label={t('How far will you travel?')}
        name="serviceRadiusKm"
        error={errors.serviceRadiusKm}
      >
        <select
          id="serviceRadiusKm"
          name="serviceRadiusKm"
          defaultValue={start?.serviceRadiusKm ?? 10}
        >
          {DISTANCES.map((distance) => (
            <option key={distance} value={distance}>
              {travelsAnywhere(distance)
                ? t('{distance} km +', { distance })
                : t('{distance} km', { distance })}
            </option>
          ))}
        </select>
      </Field>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" className="primary" disabled={saving}>
        {saving ? t('Saving…') : t('Save profile')}
      </button>
    </form>
  );
}
