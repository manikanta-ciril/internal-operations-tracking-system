import {useEmployeeWorkspace} from "../employee-workspace/context";
export function useCrmPermissions(responsePermissions){
 const workspace=useEmployeeWorkspace();
 const roles=workspace?.user?.roles;
 if(!roles)return responsePermissions||null;
 const codes=roles.map(role=>typeof role==="string"?role:role.code);
 return {manage:codes.some(role=>["general-manager","senior-manager"].includes(role)),chairman:codes.includes("chairman"),lead:codes.includes("lead-manager")};
}
