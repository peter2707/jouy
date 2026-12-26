import { createTaskSchema } from '@jouy/shared';

const good = {
  title: 'Clean my apartment',
  description: 'Two bedrooms',
  categoryId: '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d',
  budgetAmount: 1500,
  currency: 'USD',
  latitude: 11.5564,
  longitude: 104.9282,
  addressText: 'BKK1, Phnom Penh',
  address: '12 Street 278',
};

const badFields = (changes: object) =>
  createTaskSchema.safeParse({ ...good, ...changes }).error?.issues.map((i) => i.path[0]);

describe('createTaskSchema', () => {
  // 6pm UTC on 1 January is already 2 January in Cambodia.
  beforeAll(() => jest.useFakeTimers({ now: new Date('2027-01-01T18:00:00Z') }));
  afterAll(() => jest.useRealTimers());

  it('accepts a good task, with or without a due date', () => {
    expect(createTaskSchema.safeParse(good).success).toBe(true);
    expect(createTaskSchema.safeParse({ ...good, dueDate: '2027-01-03' }).success).toBe(true);
  });

  it.each([
    ['a missing title', { title: undefined }, 'title'],
    ['a title that is only spaces', { title: '        ' }, 'title'],
    ['a title over 100 characters', { title: 'x'.repeat(101) }, 'title'],
    ['a description over 2,000 characters', { description: 'x'.repeat(2001) }, 'description'],
    ['a negative budget', { budgetAmount: -1 }, 'budgetAmount'],
    ['a zero budget', { budgetAmount: 0 }, 'budgetAmount'],
    ['a fractional budget', { budgetAmount: 10.5 }, 'budgetAmount'],
    ['a budget too big for the database', { budgetAmount: 3_000_000_000 }, 'budgetAmount'],
    ['a third currency', { currency: 'THB' }, 'currency'],
    ['a latitude outside Cambodia', { latitude: 48.85 }, 'latitude'],
    ['a longitude outside Cambodia', { longitude: 2.35 }, 'longitude'],
    ['a missing latitude', { latitude: undefined }, 'latitude'],
    ['a missing address', { address: ' ' }, 'address'],
    ['a due date of today in Cambodia', { dueDate: '2027-01-02' }, 'dueDate'],
    ['a due date that does not exist', { dueDate: '2027-02-30' }, 'dueDate'],
  ])('refuses %s', (_name, changes, field) => {
    expect(badFields(changes)).toEqual([field]);
  });
});
