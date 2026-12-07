function rowsFor(records,resources){
 return records.map(record=>({Reference:record.id,Area:resources.modules[record.module].title,Type:resources.modules[record.module].types[record.type].label,Title:record.title,'Member office':record.officeName,Vertical:resources.verticals.find(item=>item.id===record.verticalId)?.name||'General',Stage:record.stage,'Current owner':record.currentOwner,'Assigned employee':record.ownerName,'Due date':record.dueDate,'Reporting period':record.values.period||record.values.financialYear||'',Created:record.createdAt,Completed:record.completedAt||'',Details:JSON.stringify(record.values),Documents:record.documents.map(item=>`${item.version}: ${item.category}: ${item.name}`).join('\n'),'CRM lead references':(record.leadReferences||[]).map(item=>item.id).join(', '),'Communication history':record.communications.map(item=>`${item.date}: ${item.channel}: ${item.contact}: ${item.outcome}: ${item.note}`).join('\n'),'Decision history':record.events.map(item=>`${item.at}: ${item.name}: ${item.action}: ${item.note}`).join('\n')}));
}
function download(bytes,type,name){const url=URL.createObjectURL(new Blob([bytes],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function exportRecords(format,records,resources,scope){
 const rows=rowsFor(records,resources),columns=Object.keys(rows[0]||{Reference:'',Title:'',Stage:''});
 if(format==='csv'){
  const cell=value=>'"'+String(value??'').replace(/^(?=[\s\u0000-\u001f]*[=+@-]|[\t\r\n])/,"'$&").replaceAll('"','""')+'"';
  download('\uFEFF'+[columns,...rows.map(row=>columns.map(key=>row[key]))].map(row=>row.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8','CIRIL-operations.csv');return;
 }
 if(format==='xlsx'){
  const imported=await import('exceljs'),Excel=imported.default||imported,book=new Excel.Workbook();book.creator='CIRIL IOTS';
  const sheet=book.addWorksheet('Operations');sheet.addRow(['CIRIL Operations',scope]);sheet.addRow(columns);rows.forEach(row=>sheet.addRow(columns.map(key=>row[key]??'')));sheet.views=[{state:'frozen',ySplit:2}];sheet.columns=columns.map(()=>({width:24}));
  download(await book.xlsx.writeBuffer(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','CIRIL-operations.xlsx');return;
 }
 const popup=window.open('','_blank');if(!popup)throw new Error('Allow the report window to print or save a PDF.');
 const doc=popup.document;doc.title='CIRIL Operations report';const style=doc.createElement('style');style.textContent='@page{size:A4 landscape;margin:15mm}body{font:11px Arial,sans-serif;color:#202830}h1{font-size:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f8f7f4}tr{break-inside:avoid}';doc.head.append(style);
 const h1=doc.createElement('h1');h1.textContent='CIRIL Operations report';doc.body.append(h1);const p=doc.createElement('p');p.textContent=scope;doc.body.append(p);
 const table=doc.createElement('table'),head=table.createTHead().insertRow(),printColumns=['Reference','Area','Title','Member office','Stage','Current owner','Due date'];
 printColumns.forEach(value=>{const cell=doc.createElement('th');cell.textContent=value;head.append(cell);});const body=table.createTBody();rows.forEach(row=>{const tr=body.insertRow();printColumns.forEach(key=>{tr.insertCell().textContent=row[key]||'';});});doc.body.append(table);popup.focus();setTimeout(()=>popup.print(),250);
}
export {rowsFor};
