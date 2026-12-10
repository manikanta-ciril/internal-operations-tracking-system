const groups = [
  ['In preparation', ['Preparation', 'Returned for correction', 'Signed copy correction']],
  ['Awaiting review', ['Internal review', 'Signed copy under review', 'Legal review', 'Chairman decision', 'On hold']],
  ['Awaiting signatures', ['Ready to send', 'Awaiting signature', 'Partially signed']],
  ['Fully signed', ['Fully signed']],
];
export function agreementSummary(records) {
  return groups.map(([label, statuses]) => [label, records.filter(record => statuses.includes(record.status)).length]);
}
export function isAgreementOverdue(record, today) {
  return !['Fully signed', 'Archived', 'Rejected'].includes(record.status) && Boolean(record.dueDate) && record.dueDate < today;
}
