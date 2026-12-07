import {Building2,Compass,MapPin,CalendarClock,ContactRound,Mail,Phone,Layers3} from "lucide-react";

import {formatOfficeVerticals} from "./office-verticals";

export default function OfficeDetails({office,year}){
 const fields=[
  ["Member office",office.name,Building2],
  ["Zone",office.zone,Compass],
  ["Location",office.location,MapPin],
  ["Renewal due",`1 January ${year+1}`,CalendarClock],
  ["Contact names",office.contactNames,ContactRound],
  ["Email",office.emails,Mail],
  ["Phone",office.phones,Phone],
  ["Verticals",formatOfficeVerticals(office.verticals),Layers3],
 ];
 return <section className="crm-member-contact" aria-labelledby="member-office-details-title">
  <h2 id="member-office-details-title"><Building2 size={18} aria-hidden="true"/>Office details</h2>
  <dl className="crm-fields">{fields.map(([label,value,Icon])=><div key={label}><dt><Icon size={14} aria-hidden="true"/>{label}</dt><dd>{value||"Not recorded"}</dd></div>)}</dl>
 </section>;
}
