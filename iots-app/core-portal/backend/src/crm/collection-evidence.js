const fs = require("node:fs/promises");
const path = require("node:path");
const {randomUUID} = require("node:crypto");
const {requireThat} = require("./collection-policy");
const root = path.resolve(__dirname,"../../../../../.local/collection-evidence");
async function storeEvidence(input,leadId,base="/api/auth/crm/collections") {
  requireThat(input && typeof input.data === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(input.data), "Attach a PDF, PNG or JPEG payment proof.");
  const bytes = Buffer.from(input.data,"base64");
  requireThat(bytes.length > 0 && bytes.length <= 2 * 1024 * 1024, "Payment proof must be 2 MB or smaller.");
  const name = String(input.name || "").replace(/[\\/\x00-\x1f]/g,"_").slice(0,160);
  const extension = path.extname(name).toLowerCase();
  const pdf = extension === ".pdf" && bytes.subarray(0,5).toString() === "%PDF-";
  const png = extension === ".png" && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = [".jpg",".jpeg"].includes(extension) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  requireThat(pdf || png || jpeg,"Use a valid PDF, PNG or JPEG file.");
  const id = randomUUID();
  await fs.mkdir(root,{recursive:true});
  await fs.writeFile(path.join(root,id),bytes,{flag:"wx"});
  return {id,name,type:pdf?"application/pdf":png?"image/png":"image/jpeg",url:`${base}/${leadId}/evidence/${id}`};
}
async function removeEvidence(id) {await fs.unlink(path.join(root,id)).catch(()=>{});}
module.exports = {storeEvidence,removeEvidence,root};
