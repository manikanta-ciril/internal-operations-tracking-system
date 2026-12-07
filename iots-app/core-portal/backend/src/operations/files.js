const fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {requireThat}=require('../crm/collection-policy');
const root=path.resolve(__dirname,'../../../../../.local/operations-evidence');
const maxBytes=10*1024*1024;
function validate(input){
 requireThat(input&&typeof input.data==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(input.data),'Attach a supported document.');
 const bytes=Buffer.from(input.data,'base64');requireThat(bytes.length&&bytes.length<=maxBytes,'Documents must be 10 MB or smaller.');
 requireThat(bytes.toString('base64').replace(/=+$/,'')===input.data.replace(/=+$/,''),'The attachment is not valid base64.');
 const name=String(input.name||'').replace(/[\\/\x00-\x1f"<>:|?*]/g,'_').slice(0,160),extension=path.extname(name).toLowerCase();
 let mime;
 if(extension==='.pdf'&&bytes.subarray(0,5).toString()==='%PDF-')mime='application/pdf';
 if(extension==='.png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime='image/png';
 if(['.jpg','.jpeg'].includes(extension)&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime='image/jpeg';
 const office={'.docx':['word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],'.pptx':['ppt/presentation.xml','application/vnd.openxmlformats-officedocument.presentationml.presentation'],'.xlsx':['xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']};
 if(office[extension]&&bytes.subarray(0,4).equals(Buffer.from([80,75,3,4]))&&bytes.includes(Buffer.from('[Content_Types].xml'))&&bytes.includes(Buffer.from(office[extension][0])))mime=office[extension][1];
 if(extension==='.csv'&&!bytes.includes(0)&&!bytes.toString('utf8').includes('\uFFFD'))mime='text/csv';
 requireThat(mime,'Use a valid PDF, PNG, JPEG, DOCX, PPTX, XLSX or UTF-8 CSV file.');
 return {bytes,name,mime,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
async function store(input,recordId,category){
 const file=validate(input),id=randomUUID();await fs.mkdir(root,{recursive:true});await fs.writeFile(path.join(root,id),file.bytes,{flag:'wx'});
 return {id,name:file.name,mime:file.mime,size:file.size,sha256:file.sha256,category,url:`/api/auth/operations/records/${recordId}/documents/${id}`};
}
async function remove(id){await fs.unlink(path.join(root,id)).catch(()=>{});}
module.exports={root,maxBytes,validate,store,remove};
