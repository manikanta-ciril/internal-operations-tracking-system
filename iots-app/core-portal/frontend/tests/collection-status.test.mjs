import {test} from "node:test";
import assert from "node:assert/strict";
import {collectionStatus} from "../src/features/crm/collection-status.js";
test("verification, final approval and Lead Manager reviewed wording stay distinct",()=>{
 assert.equal(collectionStatus("Manager review"),"Awaiting GM/SM verification");
 assert.equal(collectionStatus("Pending"),"Awaiting Chairman approval");
 assert.equal(collectionStatus("Approved",{lead:true}),"Reviewed: Chairman approved");
 assert.equal(collectionStatus("Approved",{manage:true,lead:true}),"Chairman approved");
 assert.equal(collectionStatus("Changes requested"),"Chairman requested changes");
});
