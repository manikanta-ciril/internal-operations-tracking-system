export const officeVerticalNames=["Office Space","Land","Retail","Investment","Logistics and Warehouse","Hotels","Others"];
const key=value=>value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases=new Map(officeVerticalNames.map(name=>[key(name),name]));
for(const [alias,name] of [["office","Office Space"],["lw","Logistics and Warehouse"],["logisticandwarehouse","Logistics and Warehouse"],["logisticswarehouse","Logistics and Warehouse"],["hotel","Hotels"],["other","Others"]])aliases.set(alias,name);
export function officeVerticals(value){
 const values=String(value||"").split(/[/,;\n]+/).map(part=>part.trim().replace(/\s+/g," ")).filter(Boolean);
 const unique=new Map();
 for(const value of values){const name=aliases.get(key(value))||value.toLowerCase().replace(/\b\p{L}/gu,letter=>letter.toUpperCase());unique.set(key(name),name);}
 return [...unique.values()].sort((a,b)=>{
  const left=officeVerticalNames.indexOf(a),right=officeVerticalNames.indexOf(b);
  return (left<0?99:left)-(right<0?99:right)||a.localeCompare(b);
 });
}
export const formatOfficeVerticals=value=>officeVerticals(value).join(" / ");
