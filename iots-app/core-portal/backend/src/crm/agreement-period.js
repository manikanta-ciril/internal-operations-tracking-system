const {date,requireThat}=require('./collection-policy');
function annualPeriod(start,end){
  const startDate=date(start);
  const [year,month,day]=startDate.split('-').map(Number);
  const endDate=new Date(Date.UTC(year+1,month-1,day-1)).toISOString().slice(0,10);
  requireThat(end===undefined||end===endDate,'Membership agreements use an annual term. The end date must match 12 months from the start date.');
  return {startDate,endDate};
}
module.exports={annualPeriod};
