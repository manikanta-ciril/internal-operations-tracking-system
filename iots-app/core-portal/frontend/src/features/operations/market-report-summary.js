export function marketReportSummary(records, today) {
  const reports = records.filter(record => ['request', 'submission', 'annualInput'].includes(record.type));
  const received = record => Boolean(record.values.receivedDate) || ['Received', 'Verification', 'Accepted'].includes(record.stage);
  return [
    ['Requested', reports.filter(record => record.values.requestDate).length],
    ['Awaiting Report', reports.filter(record => record.values.requestDate && !received(record) && !record.closed).length],
    ['Received', reports.filter(received).length],
    ['Overdue follow-ups', reports.filter(record => !record.closed && (record.followup?.dueDate || record.dueDate) && (record.followup?.dueDate || record.dueDate) < today).length],
  ];
}
