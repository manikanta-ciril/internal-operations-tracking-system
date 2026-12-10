const {requireThat}=require('./collection-policy');
async function requirePaidMembership(connection,officeId,year){
 const cycle=String(officeId)+'-'+String(year);
 const [[row]]=await connection.execute('SELECT payload FROM crm_membership_collections WHERE lead_id=?',[cycle]);
 const record=row&&(typeof row.payload==='string'?JSON.parse(row.payload):row.payload);
 const paid=record?.receipts?.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0)||0;
 requireThat(record?.expectedCents>0&&paid>=record.expectedCents,'GM/SM must record the full accounts-verified membership payment for '+year+' before onboarding or assigning post-payment work.');
 return cycle;
}
module.exports={requirePaidMembership};
