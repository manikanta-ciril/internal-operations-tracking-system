export const moduleRoutes={
 '/operations/member-support':'member-support',
 '/operations/design-work':'design-work','/operations/membership-expansion':'membership-expansion',
 '/crm/dbms-subscriptions':'dbms-subscriptions','/crm/market-reports':'market-reports','/crm/listings':'listings','/crm/enquiries':'enquiries',
 '/operations/printing-conferences':'printing-conferences','/operations/call-coordination':'call-coordination','/operations/lead-exchange':'lead-exchange','/operations/conferences':'conferences','/operations/member-audits':'member-audits','/operations/instructions':'instructions'
};
export function matchOperation(path){for(const [route,module] of Object.entries(moduleRoutes))if(path===route||path.startsWith(route+'/'))return {route,module,selection:path.slice(route.length+1)};return null;}
