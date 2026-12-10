export const isOpenReportTask = (task,date) => !["Cancelled", "Draft"].includes(task.status) && (task.status!=="Completed"||Boolean(date&&task.completedAt&&new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(task.completedAt))===date));

export function openReportEntries(entries, tasks, date) {
  const available = new Map(tasks.filter(task=>isOpenReportTask(task,date)).map(task => [String(task.id), task]));
  return Object.fromEntries(Object.entries(entries).filter(([id]) => available.has(id)).map(([id, entry]) =>
    [id, { ...entry, progress: available.get(id).progress ?? 0 }]));
}

export function reportProgress(report, id) {
  const value = report.taskFacts?.find(task => String(task.taskId) === String(id))?.progress ?? report.entries?.[id]?.progress;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}
