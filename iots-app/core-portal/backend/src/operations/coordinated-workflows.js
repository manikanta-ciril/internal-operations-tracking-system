// New workflow versions preserve existing record types and their histories.
module.exports = function coordinatedWorkflows(definitions, {field,select,type,required}) {
 const workflowType=(label,stages,fields,extra)=>type(label,stages,[],{...extra,fields});
 const add=(key,types,description)=>{
  for(const def of Object.values(definitions[key].types))def.legacy=true;
  definitions[key].types={...types,...definitions[key].types};definitions[key].description=description;
 };
 const link=field('reportProjectId','Annual report project','record');
 add('market-reports',{
  annualCycle:workflowType('Annual report project',['Inputs requested','Content review','Design coordination','Draft review','Final PDF approval','Quantity confirmation','Printing','Distribution','Closed'],[
   field('reportYear','Report year','year',required),field('expectedOfficeIds','Offices providing inputs','offices',required),field('coordinatorId','Coordinator & Executive','employee',{roles:['coordinator','executive']}),
   select('minimumRule','Minimum copies rule',['Policy not confirmed','Each publication','Combined total'],required),field('minimumCopies','Minimum copies','integer'),field('vendorName','Printing and distribution vendor'),field('vendorContact','Vendor contact'),field('printInstructions','Printing instructions','textarea'),field('vendorHandoffDate','Sent to printing vendor on','date')
  ],{compact:true,workflowVersion:2,reviews:['Content review','Draft review','Final PDF approval'],reviewTargets:{'Content review':'GM/SM','Draft review':'GM/SM','Final PDF approval':'Chairman'},gates:{'Inputs requested':['@Refined content'],'Content review':['coordinatorId'],'Draft review':['@Final report'],'Final PDF approval':['@Final report'],'Quantity confirmation':['printInstructions','vendorHandoffDate']},categories:['Input template','Member input','Refined content','Draft report','Review notes','Final report','Print instructions','Dispatch evidence','Delivery evidence'],finalStages:['Closed']}),
  annualInput:workflowType('Annual member input',['To request','Requested','Awaiting report','Received','Corrections required','Accepted'],[
   field('reportProjectId','Annual report project','record',required),field('requestDate','CIRIL requested on','date'),field('receivedDate','CIRIL received on','date'),field('correction','Correction needed','textarea'),field('contactPerson','Member contact'),field('contactDetails','Contact details')
  ],{compact:true,workflowVersion:2,officeRequired:true,branches:{'To request':['Requested'],Requested:['Awaiting report','Received'],'Awaiting report':['Received'],Received:['Accepted','Corrections required'],'Corrections required':['Received']},gates:{Received:['receivedDate','@Member input']},finalStages:['Accepted'],categories:['Member input','Communication evidence']})
 },'Coordinate annual member inputs, reviewed design, approved publications, print quantities and vendor distribution. Standalone member requests remain available.');
 // Standalone monthly requests are still supported for work outside an annual project.
 definitions['market-reports'].types.request.legacy=false;
 add('listings',{
  intake:workflowType('Property intake',['Received','Needs details','Ready to upload','Uploaded','Closed'],[
   field('propertyReference','Property name','text',required),field('receivedDate','Received on','date',required),field('sourceReference','Google Form / source reference'),field('propertyType','Property type','text',required),field('location','City / location','text',required),field('address','Property address'),field('area','Area offered','number'),select('areaUnit','Area unit',['sq ft','sq m','acres','Other']),field('askingPrice','Rent / price and maintenance'),field('specifications','Property details','textarea'),field('missingDetails','Missing details / photo corrections','textarea'),field('publishedDate','Uploaded on','date'),field('portalUrl','Published Office Space URL','url'),field('workPerformed','Work performed','textarea')
  ],{compact:true,workflowVersion:2,officeRequired:true,branches:{Received:['Needs details','Ready to upload'],'Needs details':['Ready to upload']},gates:{'Ready to upload':['@Property photo','portalUrl','publishedDate','workPerformed']},exceptions:['Withdrawn'],finalStages:['Closed','Withdrawn'],categories:['Property photo','Property document','Publication evidence','Communication evidence']})
 },'Check incoming property details and photographs, request corrections and record actual manual portal uploads.');
 add('enquiries',{
  forwarding:workflowType('Enquiry forwarding',['Received','Assigned','Forwarded','Closed'],[
   field('receivedDate','Enquiry received on','date',required),field('sourceReference','Email / source reference'),select('clientType','Client type',['External client','Member office'],required),field('clientName','Client / member contact','text',required),field('clientContact','Contact details','text',required),field('requirement','Requirement','textarea',required),field('location','Location'),field('listingUrl','Related listing URL','url'),field('forwardedDate','Forwarded on','date'),field('forwardedTo','Forwarded to'),select('forwardedChannel','Forwarded through',['Email','WhatsApp','Call','Other']),field('responseDate','Member response on','date'),field('memberResponse','Member response / reported outcome','textarea'),field('relatedLeadIds','Linked CRM leads','leads')
  ],{compact:true,workflowVersion:2,branches:{Received:['Assigned','Forwarded']},gates:{Assigned:['forwardedDate','forwardedTo','forwardedChannel']},categories:['Enquiry source','Forwarding evidence','Member response'],finalStages:['Closed']})
 },'Record received enquiries, assignments and actual forwarding to member offices. Add a follow-up only when required.');
 add('call-coordination',{
  meeting:workflowType('Meeting and minutes',['Scheduled','Held','Minutes recorded','Closed'],[
   select('meetingType','Meeting type',['Vertical','Client','One-to-one'],required),select('scheduleRule','Monthly pattern',['Custom date','Office: first Friday','Hotels: first Saturday','Retail: second Saturday','Logistic And Warehouse: third Saturday','Land and Logistic And Warehouse: fourth Saturday']),field('meetingDate','Meeting date','date',required),field('startTime','Start time (IST)'),field('durationMinutes','Duration (minutes)','integer'),field('zoomUrl','Zoom meeting URL','url'),field('meetingVerticalIds','Meeting verticals','verticals'),field('invitedOfficeIds','Invited member offices','offices'),field('attendedOfficeIds','Attending member offices','offices'),field('clientName','Client name'),field('purpose','Purpose / requirements','textarea',required),field('outcome','Meeting outcome','textarea'),field('actionItems','Agreed actions and owners','textarea'),field('relatedLeadIds','Linked CRM leads','leads')
  ],{compact:true,workflowVersion:2,gates:{Held:['outcome','@Minutes of meeting']},categories:['Meeting brief','Client deck','Minutes of meeting','Supporting document'],finalStages:['Closed']})
 },'Schedule vertical, client and one-to-one meetings, retain minutes and record agreed actions.');
 for(const def of Object.values(definitions['member-audits'].types)){
  def.fields.push(select('frequency','Audit schedule',['Manual','Monthly','Quarterly','Yearly']),field('nextAuditDate','Next audit date','date'));
  def.reviewTargets={'Verification pending':'GM/SM'};
 }
 for(const key of ['printing-conferences','lead-exchange','conferences'])for(const def of Object.values(definitions[key].types)){
  def.reviewTargets=Object.fromEntries(def.reviews.map(stage=>[stage,'GM/SM']));
 }
 for(const name of ['annual','zonal'])definitions.conferences.types[name].managementCreate=true;
 definitions['design-work']={title:'Design coordination',route:'/operations/design-work',description:'Source-linked design assignments, retained draft versions and Coordinator review.',types:{
  assignment:workflowType('Design assignment',['Assigned','In progress','Submitted','Completed'],[
   field('reportProjectId','Source annual report','record'),field('conferenceId','Source conference','record'),field('brief','Design brief','textarea',required),field('deliverables','Required output','textarea',required),field('reviewerId','Coordinator reviewer','employee',{roles:['coordinator','executive'],required:true})
  ],{compact:true,workflowVersion:2,createRoles:['coordinator','executive'],reviews:['Submitted'],reviewTargets:{Submitted:'Coordinator'},gates:{'In progress':['@Design output']},categories:['Source material','Design draft','Design output','Review notes'],finalStages:['Completed']})
 }};
 definitions['membership-expansion']={title:'Membership expansion',route:'/operations/membership-expansion',description:'Record prospects, outreach and interested-member handoffs to GM/SM.',types:{
  prospect:workflowType('Membership prospect',['Not contacted','Contacted','Follow-up','Interested','GM/SM discussion','Onboarding','Closed'],[
   field('organisation','Prospect organisation','text',required),field('city','City / zone','text',required),field('contactPerson','Contact person','text',required),field('contactDetails','Contact details','text',required),select('source','Source',['RERA','Google search','Referral','Upturnly','99acres','Other'],required),field('sourceReference','Source reference / URL'),field('requirements','Membership interest / notes','textarea'),field('meetingDate','GM/SM discussion date','date'),field('memberOfficeId','Office after onboarding','office')
  ],{compact:true,workflowVersion:2,createRoles:['business-development-executive'],reviews:['Interested'],reviewTargets:{Interested:'GM/SM'},branches:{Contacted:['Follow-up','Interested'],'Follow-up':['Interested']},exceptions:['Not interested','Deferred'],finalStages:['Closed','Not interested','Deferred'],categories:['Prospect research','Outreach evidence','Meeting notes','Handoff documents'],gates:{Onboarding:['memberOfficeId']}})
 }};
};
