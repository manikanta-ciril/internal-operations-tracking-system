const {requireThat}=require("./collection-policy");
const membershipPolicy=require("./membership-policy");
const {accessActor,limited}=require("./access");
const followups=require("./membership-followups");
const formatVerticals=require("./office-verticals");
const parse=value=>typeof value==="string"?JSON.parse(value):value;
async function defaults(pool,id){
 const [officeId,year]=id.split("-");
 const [[office]]=await pool.execute("SELECT id FROM member_offices WHERE id=?",[officeId]);
 requireThat(office,"Member office not found in the directory.",404);
 return {officeId,year:Number(year),periodStart:year+"-01-01",periodEnd:year+"-12-31",expectedCents:null,expectedDate:null,expectedMonth:null,receipts:[],audit:[]};
}
module.exports=function registerMemberOffices(router,{pool}){
 require("./collections")(router,{pool,ledger:{defaults:id=>defaults(pool,id),apply:membershipPolicy.apply,authorize:(user,id,connection)=>followups.authorize(connection||pool,user,id,!!connection)}});
 followups.register(router,{pool});
 require("./membership-activity")(router,{pool});
 require("./office-directory")(router,{pool});
 router.get("/api/auth/crm/member-offices",async(req,res)=>{
  try{
   const user=await accessActor(pool,req);
   const year=String(req.query.year||new Date().getFullYear());requireThat(/^20\d{2}$/.test(year),"Choose a valid membership year.",400);
   const [offices]=await pool.execute("SELECT id,name,zone,location,contacts,active,imported_at FROM member_offices ORDER BY zone,location,name");
   const [rows]=await pool.execute("SELECT lead_id,payload FROM crm_membership_collections WHERE lead_id LIKE ?",["%-"+year]);
   const [flags]=await pool.execute("SELECT cycle_id,revision,payload FROM membership_followups WHERE cycle_id LIKE ?",["%-"+year]);
   const [older]=await pool.execute("SELECT lead_id,payload FROM crm_membership_collections WHERE lead_id NOT LIKE ?",["%-"+year]);
   const [olderFlags]=limited(user)?await pool.execute("SELECT cycle_id,payload FROM membership_followups WHERE cycle_id NOT LIKE ?",["%-"+year]):[[]];
   const olderAllowed=new Set(olderFlags.filter(row=>{const flag=parse(row.payload);return flag.assignedTo===user.id&&flag.status!=="Cancelled";}).map(row=>row.cycle_id));
   const previousDues=older.flatMap(row=>{
    const cycle=row.lead_id,previousYear=Number(cycle.split("-").pop()),record=parse(row.payload);
    if(previousYear>=Number(year)||(limited(user)&&!olderAllowed.has(cycle)))return [];
    const approved=(record.receipts||[]).filter(item=>item.status==="Approved").reduce((sum,item)=>sum+item.amountCents,0),due=Math.max(0,(record.expectedCents||0)-approved);
    return due?[{officeId:cycle.split("-")[0],year:previousYear,dueCents:due}]:[];
   });
   const records=new Map(rows.map(row=>[row.lead_id,parse(row.payload)]));
   const assignments=new Map(flags.map(row=>[row.cycle_id,{...parse(row.payload),revision:row.revision}]));
   const [employees]=user.manage?await pool.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles er ON er.employee_id=e.id WHERE er.role_code='lead-manager' ORDER BY e.name"):[[]];
   const welcomeByOffice=user.manage||user.chairman?await require("./member-welcome").summaries(pool):new Map();
   const data=offices.flatMap(office=>{
    const cycle=office.id+"-"+year,followup=assignments.get(cycle)||null,record=records.get(cycle)||null;
    if(limited(user)?!followup||followup.assignedTo!==user.id||followup.status==="Cancelled":!office.active&&!record&&!followup)return [];
    const contacts=parse(office.contacts)||{};
    const welcomeSummary=welcomeByOffice.get(office.id);
    return [{id:office.id,name:office.name,zone:office.zone,location:office.location,joinedDate:contacts.joinedDate||"",welcomeStage:welcomeSummary?.stage,welcomeSummary,active:!!office.active,contactNames:contacts.contactNames||"",emails:contacts.emails||"",phones:contacts.phones||"",verticals:formatVerticals(contacts.verticals),followup,record,previousDues:previousDues.filter(item=>item.officeId===office.id)}];
   });
   res.set("Cache-Control","no-store").json({data,year,permissions:user,employees,source:"CIRIL contact directory - November 2026",importedAt:offices.reduce((latest,row)=>new Date(row.imported_at)>new Date(latest||0)?row.imported_at:latest,null)});
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:"Member offices could not be loaded. Retry shortly."});}
 });
};
module.exports.defaults=defaults;
