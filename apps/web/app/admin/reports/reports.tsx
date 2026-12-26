'use client';

import type { Report } from '@jouy/shared';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../components/auth-provider';
import { useText } from '../../../components/choices-provider';
import { REASONS } from '../../../components/report-form';
import { formatDateTime } from '../../../lib/format-date';

/** For the people who run Jouy. The API decides who that is, and refuses everyone else. */
export function Reports() {
  const { callApi } = useAuth();
  const { t, tMessage, language } = useText();
  const [reports, setReports] = useState<Report[]>();
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    const response = await callApi('/admin/reports');
    if (!response.ok) {
      throw new Error(
        response.status === 403 ? 'Only for admins' : 'Something went wrong. Please try again.',
      );
    }
    return (await response.json()) as Report[];
  }, [callApi]);

  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setReports(result),
      (error: Error) => current && setProblem(error.message),
    );
    return () => {
      current = false;
    };
  }, [load]);

  async function markHandled(id: string) {
    try {
      await callApi(`/admin/reports/${id}/handled`, { method: 'POST' });
      setReports(await load());
    } catch (error) {
      setProblem((error as Error).message);
    }
  }

  if (problem) {
    return (
      <p role="alert" className="problem">
        {tMessage(problem)}
      </p>
    );
  }
  if (!reports) {
    return <p className="muted">{t('Loading…')}</p>;
  }
  if (reports.length === 0) {
    return <p className="panel">{t('No reports.')}</p>;
  }
  return (
    <ul className="stack">
      {reports.map((report) => (
        <li key={report.id} className="panel">
          <div className="row">
            <span className={`tag ${report.handledAt ? '' : 'tag-pending'}`}>
              {report.handledAt ? t('Handled') : t('New')}
            </span>
            <strong>{t(REASONS[report.reason])}</strong>
          </div>
          <p>
            {report.personId ? t('Person') : t('Task')}:{' '}
            {report.taskId ? (
              <Link href={`/tasks/${report.taskId}`}>{report.about}</Link>
            ) : (
              report.about
            )}
          </p>
          {report.personId && <p className="muted small">{report.personId}</p>}
          {report.details && <p className="typed">{report.details}</p>}
          <p className="muted small">
            {tMessage(report.reporterName)} · {formatDateTime(report.createdAt, language)}
          </p>
          {!report.handledAt && (
            <button type="button" onClick={() => markHandled(report.id)}>
              {t('Mark as handled')}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
