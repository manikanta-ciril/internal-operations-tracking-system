import {leadSummary} from "./lead-summary";
const present = value => value !== null && value !== undefined && value !== "";
function displayValue(key, value) {
  if (/(?:date|created|updated|assignedAt|At|_at)$/.test(key) && typeof value === "string") {
    // CRM timestamps without offsets retain their source-local clock time.
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?/.exec(value);
    if (match) {
      const [, year, month, day, hour, minute] = match;
      const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
      const label = date.toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
      return hour === undefined ? label : label + ", " + (Number(hour) % 12 || 12) + ":" + minute + " " + (Number(hour) >= 12 ? "pm" : "am");
    }
  }
  return String(value);
}
function Fields({record, fields}) {
  return <dl className="crm-fields">{fields.filter(([key]) => present(record[key])).map(([key,label]) =>
    <div key={key}><dt>{label}</dt><dd>{displayValue(key, record[key])}</dd></div>)}</dl>;
}
function Records({title, records = [], fields}) {
  return <section className="crm-detail-section"><h3>{title}</h3>{records.length
    ? records.map((record,index) => <div className="crm-record" key={index}><Fields record={record} fields={fields} /></div>)
    : <p className="crm-muted">No records available.</p>}</section>;
}
const requirementFields = [
  ["transaction_type","Transaction"],["clienttype","Client type"],["selectRequirement","Requirement"],
  ["otherlocations","Other locations"],["area_from","Area from"],["area_to","Area to"],
  ["area_from_units","Area unit"],["budget_from","Budget from"],["budget_to","Budget to"],["units","Budget unit"],
  ["noofcarparking","Car parking spaces"],["areabrief","Area brief"],["otherdetails","Requirement notes"],
  ["carpet_area","Carpet area"],["office_type","Office type"],["office_status","Office status"],
  ["office_completion_date","Office completion"],["office_area_brief","Office brief"],
  ["lw_height_from","Warehouse height from"],["lw_height_to","Warehouse height to"],["lw_electricity","Warehouse electricity"],
  ["lw_constructed_area_from","Constructed area from"],["lw_constructed_area_to","Constructed area to"],
  ["retail_height_from","Retail height from"],["retail_floor_from","Retail floor from"],
  ["investment_property_details","Investment property"],["investment_location","Investment location"],
  ["land_frontage_from","Land frontage from"],["land_road_from","Road width from"],
  ["hotels_keys_from","Hotel keys from"],["hotels_keys_to","Hotel keys to"],["hotels_agreement_type","Hotel agreement"],
];
export default function LeadDetails({lead}) {
  const summary = leadSummary(lead);
  const financial = lead.financial_details?.[0] || {};
  return <>
    <section className="crm-detail-section"><h3>Ownership & stage</h3><Fields record={{assigned:lead.assigned_user?.name,organisation:lead.organisation?.companyName,creator:lead.created_by?.name,negotiation:lead.negotiation,created:lead.created_at,assignedAt:lead.assigned_date}}
      fields={[["assigned","Assigned to"],["organisation","Member organisation"],["creator","Created by"],["negotiation","Negotiation"],["created","Created"],["assignedAt","Assigned"]]} /></section>
    <Records title="Client & contact" records={lead.client_details} fields={[["companyname","Company"],["firstname","First name"],["lastname","Last name"],["designation","Designation"],["email","Email"],["mobileno1","Mobile"],["mobileno2","Additional mobile"],["officeno","Office phone"],["client_address","Address"],["con_name","Contact person"],["con_email","Contact email"],["con_mobileno","Contact mobile"]]} />
    <section className="crm-detail-section"><h3>Lead receiver</h3><div className="crm-identity-chips"><span className="crm-status">{summary.receiver}</span>{summary.receiverFirm && <span className="crm-status">{summary.receiverFirm}</span>}</div><Fields record={{share:financial.financial_receiver_share,email:lead.assigned_user?.email,assignedAt:lead.assigned_date}} fields={[["share","Brokerage share (%)"],["email","Email"],["assignedAt","Assigned"]]} /></section>
    <section className="crm-detail-section"><h3>Lead giver</h3><div className="crm-identity-chips"><span className="crm-status">{summary.giver}</span>{summary.giverFirm && <span className="crm-status">{summary.giverFirm}</span>}</div><Fields record={{share:financial.financial_giver_share,email:lead.created_by?.email,created:lead.created_at}} fields={[["share","Brokerage share (%)"],["email","Email"],["created","Generated"]]} /></section>
    <Records title="Property & requirement" records={lead.requirements_details} fields={requirementFields} />
    <Records title="Brokerage breakdown" records={lead.brokerage} fields={[["area","Area"],["rentRate","Rent rate"],["outrightRate","Outright rate"],["rate","Rate"],["leaseDays","Lease days"],["total","Total"],["totalBrokerage","Total brokerage"],["LGshare","Lead giver share"],["LRshare","Lead receiver share"],["cirilRoyalty","CIRIL royalty"],["createdAt","Recorded"],["updatedAt","Updated"]]} />
    <Records title="Payment history" records={lead.payments} fields={[["payment_date","Payment date"],["payment_status_label","Payment status"],["payment_remarks","Payment notes"],["created_at","Recorded"]]} />
    <Records title="Financial agreement" records={lead.financial_details} fields={[["financial_giver_name","Lead giver"],["financial_receiver_name","Lead receiver"],["financial_giver_share","Giver share"],["financial_receiver_share","Receiver share"],["financial_ciril_share","CIRIL royalty (%)"],["financial_remarks","Financial notes"],["financial_document_type","Document type"],["financial_document_file","Document reference"]]} />
    <Records title="Proposals & documents" records={lead.proposels} fields={[["type","Proposal type"],["filename","File reference"],["createdAt","Created"],["updatedAt","Updated"]]} />
    <Records title="Assignment history" records={lead.lead_assigns} fields={[["organisation_name","Organisation"],["vertical_name","Vertical"],["assigned_date","Assigned"]]} />
    <Records title="Notes & follow-ups" records={lead.lead_remarks_histrory} fields={[["author_name","Added by"],["remarks","Note"],["created_at","Date"]]} />
    <Records title="Stage history" records={lead.lead_statuses} fields={[["status_label","Status"],["organisation_name","Organisation"],["vertical_name","Vertical"],["created_at","Date"]]} />
  </>;
}
