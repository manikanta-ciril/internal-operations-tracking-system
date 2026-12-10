// Existing record types remain readable; new records use the corrected CIRIL coordination model.
module.exports = function memberWorkflows(definitions, {field, select, type, required}) {
  const replace = (module, key, definition) => {
    for (const previous of Object.values(definitions[module].types)) previous.legacy = true;
    definitions[module].types = {[key]: definition, ...definitions[module].types};
  };
  const reportFields = [
    select('periodType', 'Reporting cycle', ['Month', 'Quarter', 'Half-year', 'Year', 'Other'], required),
    field('period', 'Report period', 'text', required),
    field('requestDate', 'CIRIL requested on', 'date'),
    field('receivedDate', 'CIRIL received on', 'date'),
    field('contactPerson', 'Member contact'),
    field('contactDetails', 'Contact details'),
  ];
  replace('market-reports', 'request', type('Member market report', ['Requested', 'Received', 'Closed'], [], {
    fields: reportFields, compact: true, officeRequired: true,
    gates: {Requested: ['requestDate'], Received: ['receivedDate']},
    categories: ['Market report', 'Communication evidence'], finalStages: ['Closed'],
  }));
  definitions['market-reports'].description = 'Track reports CIRIL requests from, or receives from, each member office for a month or reporting period.';
  replace('listings', 'posted', type('Listing work log', ['Recorded', 'Closed'], [], {
    compact: true, officeRequired: true,
    fields: [field('propertyReference','Property name','text',required),field('publishedDate','Posted on','date',required),field('portalUrl','Office Space listing URL','url',required),field('propertyType','Property type','text',required),field('location','City / location','text',required),field('address','Property address'),field('area','Area offered','number'),select('areaUnit','Area unit',['sq ft','sq m','acres','Other']),field('furnishing','Furnishing'),field('askingPrice','Rent / price and maintenance'),field('amenities','Amenities','textarea'),field('specifications','Building and property details','textarea'),field('workPerformed','Work performed','textarea',required)],
    categories:['Publication evidence','Property photo'], finalStages:['Closed'],
  }));
  definitions.listings.description='Record listings you posted or updated on officespace.ciril.in. This page logs your work.';
  replace('enquiries','conversation',type('Client / member enquiry',['Open','Follow-up','Closed'],[],{
    compact:true,
    fields:[select('clientType','Client type',['External client','Member office'],required),field('clientName','Client / member contact','text',required),field('clientContact','Contact details','text',required),field('callDate','Contact date','date',required),select('channel','Channel',['Call','Email','WhatsApp','Meeting','Other'],required),field('requirement','Requirement / enquiry','textarea',required),field('location','Location preference'),field('budget','Budget / area needed'),field('listingUrl','Related portal listing URL','url'),field('outcome','Conversation outcome','textarea',required),field('contactPerson','Coordinating member contact')],
    gates:{'Follow-up':['outcome']},categories:['Communication evidence','Client requirement'],finalStages:['Closed'],
  }));
  definitions.enquiries.description='Record conversations with external clients or member offices, outcomes and the next follow-up.';
  replace('dbms-subscriptions','subscription',type('DBMS office subscription',['Not discussed','Introduced','Interested','Agreement pending','Payment pending','Active','Archived'],[],{
    compact:true,officeRequired:true,
    fields:[field('contactPerson','Member contact'),field('contactDetails','Contact details'),field('discussionDate','Introduced / discussed on','date'),field('informationRequested','Member requirements / interest notes','textarea'),field('subscriptionStart','Subscription starts','date'),field('subscriptionEnd','Subscription ends','date'),field('agreementReference','DBMS agreement reference'),field('signedDate','Agreement signed on','date'),field('externalReference','DBMS subscription / access reference')],
    gates:{'Not discussed':['contactPerson','discussionDate'],Introduced:['informationRequested'],'Agreement pending':['agreementReference','signedDate','subscriptionStart','subscriptionEnd','@Signed DBMS agreement']},
    categories:['DBMS agreement draft','Signed DBMS agreement','Information pack','Access confirmation'],
    reviews:['Agreement pending'],exceptions:['Not interested','Deferred'],finalStages:['Archived','Not interested','Deferred'],
  }));
  replace('dbms-subscriptions','coordination',type('DBMS interest coordination',['Open','Closed'],[],{
    compact:true,officeRequired:true,
    fields:[select('interest','Member interest',['Interested','Not interested'],required),field('discussionDate','Discussed on','date',required),field('remarks','Remarks','textarea',required)],
    categories:['Communication evidence'],finalStages:['Closed'],
  }));
  definitions['dbms-subscriptions'].description='Record member interest in the CIRIL property database, discussion, follow-up date and remarks.';
};
