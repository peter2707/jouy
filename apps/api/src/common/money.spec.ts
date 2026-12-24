import { formatMoney, parseMoney } from '@jouy/shared';

describe('money', () => {
  it.each([
    ['12', 'USD', 1200],
    ['12.5', 'USD', 1250],
    ['0.29', 'USD', 29],
    ['1,234.56', 'USD', 123456],
    ['50000', 'KHR', 50000],
    [' 50,000 ', 'KHR', 50000],
    ['1,000,000', 'KHR', 1000000],
  ] as const)('reads %s %s as %i', (text, currency, amount) => {
    expect(parseMoney(text, currency)).toBe(amount);
  });

  it.each([
    ['', 'USD'],
    ['abc', 'USD'],
    ['-5', 'USD'],
    ['1.234', 'USD'],
    ['12,50', 'USD'],
    ['1e5', 'KHR'],
    ['100.5', 'KHR'],
  ] as const)('refuses "%s" %s', (text, currency) => {
    expect(parseMoney(text, currency)).toBeNull();
  });

  it('formats both currencies', () => {
    expect(formatMoney(1250, 'USD')).toBe('$12.50');
    expect(formatMoney(123405, 'USD')).toBe('$1,234.05');
    expect(formatMoney(50000, 'KHR')).toBe('50,000 ៛');
  });
});
