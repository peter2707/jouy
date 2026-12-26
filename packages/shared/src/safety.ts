import { z } from 'zod';

export const REPORT_REASONS = ['scam', 'unsafe', 'rude', 'fake', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const createReportSchema = z
  .object({
    taskId: z.uuid().optional(),
    personId: z.uuid().optional(),
    reason: z.enum(REPORT_REASONS, 'Choose a reason'),
    details: z.string().trim().max(1000, 'Use 1,000 characters or fewer'),
  })
  .refine((report) => Boolean(report.taskId) !== Boolean(report.personId), {
    message: 'Report one task or one person',
    path: ['taskId'],
  });
export type CreateReportInput = z.infer<typeof createReportSchema>;

/** For the people who run Jouy only. */
export interface Report {
  id: string;
  reason: ReportReason;
  details: string;
  /** The task's title or the person's name when it was reported, in case it changes or goes. */
  about: string;
  taskId: string | null;
  personId: string | null;
  reporterName: string;
  createdAt: string;
  handledAt: string | null;
}

export interface BlockedPerson {
  id: string;
  name: string;
}

/** The name of someone who deleted their account. The website translates it. */
export const DELETED_NAME = 'Deleted account';
