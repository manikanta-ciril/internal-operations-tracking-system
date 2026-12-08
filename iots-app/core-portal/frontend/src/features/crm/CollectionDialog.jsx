import {useEffect,useRef} from "react";
import {X} from "lucide-react";
import {Tooltip} from "@heroui/tooltip";
import {Button} from "../../shared/work-ui/button";
import './crm.css';
export function IconAction({label,children,...props}) {
 return <Tooltip content={label} delay={250} classNames={{content:"crm-action-tooltip"}}><Button type="button" variant="outline" aria-label={label} {...props}>{children}</Button></Tooltip>;
}
export default function CollectionDialog({title,onClose,children,wide=false}) {
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close();},[]);
 return <dialog ref={ref} className={"crm-collection-dialog"+(wide?" crm-proof-dialog":"")} aria-labelledby="collection-dialog-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <header><h2 id="collection-dialog-title">{title}</h2><IconAction label="Close dialog" onClick={onClose}><X size={18}/></IconAction></header>{children}
 </dialog>;
}
