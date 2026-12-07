function royaltyDefaults(lead) {
  const financial = lead.financial_details?.[0] || {};
  const raw = financial.financial_ciril_share;
  const percent = raw !== null && raw !== undefined && String(raw).trim() !== "" ? Number(raw) : 7.5;
  const brokerage = [...(lead.brokerage || [])].reverse().find(item => item.cirilRoyalty !== null && item.cirilRoyalty !== undefined && String(item.cirilRoyalty).trim() !== "");
  const amount = brokerage ? Number(brokerage.cirilRoyalty) : NaN;
  return {royaltyPercent:Number.isFinite(percent) && percent >= 7.5 && percent <= 100 ? percent : 7.5, expectedCents:Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null, expectedMonth:null,expectedDate:null,receipts:[],audit:[]};
}
function withRoyaltyDefaults(lead,record) {
  const defaults=royaltyDefaults(lead);
  const result={...defaults,...record};
  if(result.expectedCents === null && !result.audit.some(item=>item.action === "expectation"))result.expectedCents=defaults.expectedCents;
  return result;
}
module.exports = {royaltyDefaults,withRoyaltyDefaults};
