const isUnrequestedAnnualInput = record =>
  record.type === 'annualInput' &&
  record.stage === 'To request' &&
  !record.values?.requestDate &&
  !record.followup?.dueDate;

function isOverdueReport(record, today) {
  if (record.closed || isUnrequestedAnnualInput(record)) return false;
  const due = record.followup?.dueDate || record.dueDate;
  if (!due || due >= today) return false;
  if (!record.followup?.dueDate && record.createdAt && due <= record.createdAt.slice(0, 10)) {
    return false;
  }
  return true;
}

export function marketReportSummary(records, today) {
  const reports = records.filter(record => ['request', 'submission', 'annualInput'].includes(record.type));
  const received = record =>
    Boolean(record.values?.receivedDate) || ['Received', 'Verification', 'Accepted'].includes(record.stage);
  return [
    ['Requested', reports.filter(record => record.values?.requestDate).length],
    ['Awaiting Report', reports.filter(record => record.values?.requestDate && !received(record) && !record.closed).length],
    ['Received', reports.filter(received).length],
    ['Overdue follow-ups', reports.filter(record => isOverdueReport(record, today)).length],
  ];
}
