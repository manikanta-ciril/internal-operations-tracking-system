export const isOpenReportTask = task => !["Completed", "Cancelled", "Draft"].includes(task.status);

export function openReportEntries(entries, tasks) {
  const available = new Map(tasks.filter(isOpenReportTask).map(task => [String(task.id), task]));
  return Object.fromEntries(Object.entries(entries).filter(([id]) => available.has(id)).map(([id, entry]) =>
    [id, { ...entry, progress: available.get(id).progress ?? 0 }]));
}

export function reportProgress(report, id) {
  const value = report.taskFacts?.find(task => String(task.taskId) === String(id))?.progress ?? report.entries?.[id]?.progress;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}
