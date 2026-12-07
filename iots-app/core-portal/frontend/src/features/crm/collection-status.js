export function collectionStatus(status,permissions={}){
 if(status==="Manager review")return "Awaiting GM/SM verification";
 if(status==="Pending")return "Awaiting Chairman approval";
 if(status==="Approved")return permissions.lead&&!permissions.manage&&!permissions.chairman?"Reviewed: Chairman approved":"Chairman approved";
 if(status==="Changes requested")return "Chairman requested changes";
 return status;
}
