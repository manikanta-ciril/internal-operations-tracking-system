function taskStatus(item){
 if(["Completed","Cancelled","Changes requested","In review"].includes(item.status))return item.status;
 if(item.kind.endsWith("review"))return "Assigned";
 return ["Open","Assigned"].includes(item.status)?"Assigned":"In progress";
}
export function linkedTasks(items=[]){
 const sources=new Map();
 const priority=task=>task.status==="Changes requested"?3:task.sourceKind.endsWith("review")?2:1;
 for(const item of items){
  if(item.kind==="Task")continue;
  const task={id:item.id,title:item.title,category:item.kind,status:taskStatus(item),sourceStatus:item.status,sourceKind:item.kind,sourcePath:item.path,
   due:item.dueDate||null,assignedAt:item.assignedAt||null,createdAt:item.assignedAt||null,brief:[item.nextAction,item.instructions].filter(Boolean).join(". "),
   nextAction:item.nextAction,priority:item.priority||"Not set",events:[],versions:[]};
  const current=sources.get(item.path);
  if(!current||priority(task)>priority(current))sources.set(item.path,task);
 }
 return [...sources.values()];
}
