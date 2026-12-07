import {useId} from "react";
import {Popover} from "radix-ui";
import {ChevronDown} from "lucide-react";
import {Button} from "../../shared/work-ui/button";

export default function OfficeVerticalFilter({items,selected,onChange,officeCount,disabled=false}){
 const labelId=useId(),valueId=useId();
 function toggle(value){
  const next=new Set(selected);
  if(next.has(value))next.delete(value);else next.add(value);
  onChange(next);
 }
 return <div className="office-vertical-filter">
  <span id={labelId}>Verticals</span>
  <Popover.Root>
   <Popover.Trigger asChild><Button disabled={disabled} variant="outline" className="office-vertical-trigger" aria-labelledby={`${labelId} ${valueId}`}>
    <span id={valueId}>{selected.size?`${selected.size} selected`:"All verticals"}</span><ChevronDown size={16} aria-hidden="true"/>
   </Button></Popover.Trigger>
   <Popover.Content className="office-vertical-popover" sideOffset={6} align="start" aria-label="Filter by verticals">
    <div className="office-vertical-actions"><Button variant="ghost" onClick={()=>onChange(new Set(items.map(item=>item.id)))}>Select all</Button><Button variant="ghost" onClick={()=>onChange(new Set())}>Clear</Button></div>
    <div className="office-vertical-options">{items.map(item=><label key={item.id}>
     <input type="checkbox" checked={selected.has(item.id)} onChange={()=>toggle(item.id)}/><span>{item.id}</span>{item.count!==undefined&&<small>{item.count} {item.count===1?"office":"offices"}</small>}
    </label>)}</div>
    {officeCount!==undefined&&<p className="crm-muted">{officeCount} matching {officeCount===1?"office":"offices"}. Matches all selected verticals.</p>}
   </Popover.Content>
  </Popover.Root>
 </div>;
}
