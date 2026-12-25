import { MIN_CPSC_RECORDS } from '../../src/data/cpsc-list';

export function fullCpscList(...notices: object[]): object[] {
  const fillers = Array.from({ length: MIN_CPSC_RECORDS - notices.length }, (_, index) => ({
    RecallID: 1_000_000 + index,
    RecallNumber: `test-${index}`,
    Title: 'Widget recall',
  }));
  return [...notices, ...fillers];
}
