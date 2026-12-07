const names=["Office Space","Land","Retail","Investment","Logistics and Warehouse","Hotels","Others"];
const key=value=>value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases=new Map(names.map(name=>[key(name),name]));
for(const [alias,name] of [["office","Office Space"],["lw","Logistics and Warehouse"],["logisticandwarehouse","Logistics and Warehouse"],["logisticswarehouse","Logistics and Warehouse"],["hotel","Hotels"],["other","Others"]])aliases.set(alias,name);
module.exports=function formatVerticals(value){
 const unique=new Map();
 for(const part of String(value||"").split(/[/,;\n]+/)){
  const value=part.trim().replace(/\s+/g," ");if(!value)continue;
  const name=aliases.get(key(value))||value.toLowerCase().replace(/\b\p{L}/gu,letter=>letter.toUpperCase());unique.set(key(name),name);
 }
 return [...unique.values()].sort((a,b)=>{
  const left=names.indexOf(a),right=names.indexOf(b);
  return (left<0?99:left)-(right<0?99:right)||a.localeCompare(b);
 }).join(" / ");
};
