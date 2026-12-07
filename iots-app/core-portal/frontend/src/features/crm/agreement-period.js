export function annualEnd(start){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start||''))return '';
  const [year,month,day]=start.split('-').map(Number);
  return new Date(Date.UTC(year+1,month-1,day-1)).toISOString().slice(0,10);
}
export function nextRenewal(end){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(end||''))return '';
  const [year,month,day]=end.split('-').map(Number);
  return new Date(Date.UTC(year,month-1,day+1)).toISOString().slice(0,10);
}
