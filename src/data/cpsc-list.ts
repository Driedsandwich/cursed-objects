// CPSC returned 10,144 notices for every query tested on 2026-12-25. This floor sits a little
// below that, so a few withdrawn notices do not turn every check into a failure, and above
// 10,000, so a reply capped at that round number is still caught. The snapshot build and the
// live lookups share it. Raise it as the list grows; before lowering it, confirm the full count.
export const MIN_CPSC_RECORDS = 10_100;
