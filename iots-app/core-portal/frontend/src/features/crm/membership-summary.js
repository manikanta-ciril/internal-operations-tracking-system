export function membershipSummary(office,today){
 const record=office.record,receipts=record?.receipts||[];
 const fee=record?.expectedCents??null;
 const approved=receipts.filter(item=>item.status==="Approved").reduce((sum,item)=>sum+item.amountCents,0);
 const pending=receipts.filter(item=>["Pending","Manager review"].includes(item.status)).reduce((sum,item)=>sum+item.amountCents,0);
 const due=fee===null?null:Math.max(0,fee-approved);
 const status=fee===null?"Fee not set":due===0?"Paid":approved>0?"Partly paid":"Unpaid";
 const overdue=due>0&&!!record.expectedDate&&record.expectedDate<today;
 const returned=receipts.find(item=>item.status==="Changes requested");
 const manager=receipts.find(item=>item.status==="Manager review"),chairman=receipts.find(item=>item.status==="Pending");
 const followup=office.followup&&!['Completed','Cancelled'].includes(office.followup.status)?office.followup:null;
 const next=returned?{action:"Correct returned payment details",owner:returned.returnTo||"GM/SM",date:null,reason:returned.reviewNote||returned.returnNote}
  :manager?{action:"Verify payment update",owner:"GM/SM",date:null}
  :chairman?{action:"Review payment proof",owner:"Chairman",date:null}
  :followup?{action:followup.type||"Contact member office",owner:followup.assignedName||"Lead Manager",date:followup.dueDate}
  :fee===null?{action:"Set annual membership fee",owner:"GM/SM",date:null}
  :due>0?{action:"Assign payment follow-up",owner:"GM/SM",date:record.expectedDate}
  :{action:"No payment action required",owner:"—",date:null};
 const review=returned?"Returned for correction":manager?"Awaiting GM/SM":chairman?"Awaiting Chairman":"No review pending";
 return {fee,approved,pending,due,status,overdue,next,review};
}
