import {RefreshCw} from "lucide-react";
export default function CrmSyncStatus({sync}){
 if(!sync)return null;
 const instant=sync.lastSuccess?new Date(sync.lastSuccess):null;
 const label=instant&&!Number.isNaN(instant.getTime())?instant.toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",hour12:true,timeZone:"Asia/Kolkata"})+" IST":"Waiting for first sync";
 return <p className="crm-sync-status"><RefreshCw size={14} aria-hidden="true"/><span>CRM last synced <time dateTime={instant&&!Number.isNaN(instant.getTime())?instant.toISOString():undefined}>{label}</time>{sync.status==="syncing"?" / Updating saved copy":sync.status==="error"?" / Update delayed; showing saved copy":""}</span></p>;
}
