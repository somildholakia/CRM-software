import { sampleNotes, extraTasks, sampleViews, sampleAssignment } from './sample-content.mjs';
import { stages, validDeal, sum, matching, sortedDeals } from './domain.mjs';

export const owners = ['Alex Morgan', 'Jordan Lee', 'Sam Rivera'];
export const priorities = ['Standard', 'High'];
export const limits = Object.freeze({ deals: 250, tasks: 500, views: 12, activity: 100, bytes: 512000 });
export const icon = Object.freeze({ task: '✓', book: '⌁', note: '▤' });
const stageWeights = { new: 0.15, qualified: 0.40, proposal: 0.72, won: 1 };
const filled = (s,max) => typeof s==='string' && s===s.trim() && s.length>0 && s.length<=max;
const idValid = s => filled(s,100) && /^[a-zA-Z0-9-]+$/.test(s);
export function localDay(date=new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function dateAfter(days,origin=new Date()) {
  const date = new Date(origin);
  date.setDate(date.getDate()+days);
  return localDay(date);
}
export const validDate = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export function seedWorkspace(seed, now=new Date()) {
  return {
    deals:seed.deals.map((d,i)=>{
      const [owner,priority]=sampleAssignment[d.id]??[i%owners.length,i%3===0?'High':'Standard'];
      return {...d, owner:owners[owner], priority, notes:sampleNotes[d.id]??''};
    }),
    activity:seed.activity,
    tasks:[
      {id:'t1',dealId:'d06',name:'Follow up on commerce proposal',due:dateAfter(0,now),done:false},
      {id:'t2',dealId:'d04',name:'Confirm portal requirements',due:dateAfter(2,now),done:false},
      {id:'t3',dealId:'d08',name:'Send handoff checklist',due:dateAfter(-1,now),done:true},
      ...extraTasks.filter(([,dealId])=>seed.deals.some(d=>d.id===dealId)).map(([id,dealId,name,offset,done])=>({id,dealId,name,due:dateAfter(offset,now),done})),
    ],
    views:sampleViews.map(v=>({...v}))
  };
}
export function validExtendedDeal(d) {
  return !!d && idValid(d.id) && validDeal(d) && (d.owner===''||owners.includes(d.owner)) && priorities.includes(d.priority)
    && typeof d.notes==='string' && d.notes.length<=1000;
}
export function validTask(task) {
  return !!task && idValid(task.id) && filled(task.name,90) && validDate(task.due) && idValid(task.dealId) && typeof task.done==='boolean';
}
export function validView(view) {
  return !!view && idValid(view.id) && filled(view.name,32) && typeof view.query==='string' && view.query.length<=80
    && (!view.stage||stages.some(s=>s.id===view.stage)) && (!view.owner||owners.includes(view.owner)||view.owner==='unassigned')
    && (!view.priority||priorities.includes(view.priority)) && ['board','table'].includes(view.layout)
    && ['board','value','close'].includes(view.sort) && ['stage','owner','priority'].every(k=>typeof view[k]==='string');
}
const unique = rows => new Set(rows.map(row=>row.id)).size===rows.length;
export function validateWorkspace(data) {
  if (!data || !Array.isArray(data.deals) || data.deals.length>limits.deals || !data.deals.every(validExtendedDeal) || !unique(data.deals)) return false;
  const dealIds = new Set(data.deals.map(d=>d.id));
  return Array.isArray(data.tasks) && data.tasks.length<=limits.tasks && data.tasks.every(t=>validTask(t)&&dealIds.has(t.dealId)) && unique(data.tasks)
    && Array.isArray(data.views) && data.views.length<=limits.views && data.views.every(validView) && unique(data.views)
    && Array.isArray(data.activity) && data.activity.length<=limits.activity && data.activity.every(a=>a&&idValid(a.id)&&filled(a.summary,180)&&typeof a.detail==='string'&&a.detail.length<=250&&typeof a.time==='string'&&Number.isFinite(Date.parse(a.time))&&(!Object.hasOwn(a,'type')||['deal','task','workspace'].includes(a.type))) && unique(data.activity);
}
export function readStored(data, seeded) {
  if (validateWorkspace(data)) return data;
  if (!data || !Array.isArray(data.deals) || Object.hasOwn(data,'tasks')) return seeded;
  const converted = {...data,deals:data.deals.map(d=>({...d,owner:'',priority:'Standard',notes:''})),tasks:[],views:[]};
  return validateWorkspace(converted) ? converted : seeded;
}
export function serializeWorkspace(state) {
  return JSON.stringify({ product:'relay-crm', version:2, workspace:state },null,2);
}
export function parseWorkspace(text) {
  if (typeof text!=='string' || new TextEncoder().encode(text).byteLength>limits.bytes) throw new Error('Choose a Relay JSON backup smaller than 500 KB.');
  let parsed;
  try { parsed=JSON.parse(text); } catch { throw new Error('This file is not valid JSON. No data changed.'); }
  if (parsed?.product!=='relay-crm'||parsed.version!==2||!validateWorkspace(parsed.workspace)) throw new Error('This is not a valid Relay workspace backup. No data changed.');
  return parsed.workspace;
}
export function ownershipFilter(rows, owner='', priority='') {
  return rows.filter(d=>(!owner||(owner==='unassigned'?!d.owner:d.owner===owner))&&(!priority||d.priority===priority));
}
export function taskGroups(rows, asOf) {
  const byDue = [...rows].sort((a,b)=>a.due.localeCompare(b.due)||a.name.localeCompare(b.name));
  return { overdue:byDue.filter(t=>!t.done&&t.due<asOf), today:byDue.filter(t=>!t.done&&t.due===asOf), upcoming:byDue.filter(t=>!t.done&&t.due>asOf), complete:byDue.filter(t=>t.done).reverse() };
}
export function aggregateCompanies(rows) {
  const entries = new Map();
  for (const deal of rows) {
    const key = deal.company.toLocaleLowerCase();
    if (!entries.has(key)) entries.set(key, {name:deal.company, deals:[], contacts:new Set()});
    const entry=entries.get(key);
    entry.contacts.add(deal.contact.toLocaleLowerCase());
    entry.deals.push(deal);
  }
  return [...entries.values()].map(c=>({...c, total:sum(c.deals), open:sum(c.deals.filter(d=>d.stage!=='won')), contactCount:c.contacts.size})).sort((a,b)=>b.open-a.open||a.name.localeCompare(b.name));
}
export function pipelineAnalytics(rows) {
  const open=rows.filter(d=>d.stage!=='won');
  const weighted = Math.round(open.reduce((total,d)=>total+d.value*stageWeights[d.stage],0));
  return {weighted, total:sum(open), byStage:stages.map(s=>({label:s.label, value:sum(rows.filter(d=>d.stage===s.id)), weight:stageWeights[s.id]}))};
}
export function applyBulkMove(rows, ids, stage) {
  if(!stages.some(s=>s.id===stage)) return {rows,changed:0};
  let changed=0;
  const moved=rows.map(row=>{
    if(!ids.has(row.id)||row.stage===stage) return row;
    changed++;
    return {...row,stage};
  });
  return {rows:moved,changed};
}

// Use spreadsheet-compatible quoting; prevent formula execution in imported text.
function csvCell(input) {
  if (typeof input==='number') return String(input);
  const value=String(input??'').replaceAll('\r\n','\n');
  const safe=/^[\t\r\n]|^\s*[=+\-@]/u.test(value) ? "'"+value : value;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function pipelineCsv(rows) {
  const columns=['Deal', 'Company', 'Contact', 'Stage', 'Owner', 'Priority', 'Value (USD)', 'Expected close'];
  return [columns,...rows.map(d=>[d.name,d.company,d.contact,stages.find(s=>s.id===d.stage)?.label,d.owner||'Unassigned',d.priority,d.value,d.close])]
    .map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function dealDraft(deal, stage) {
  if (deal) return {name:(deal.name.slice(0,63).trimEnd()+' (copy)'),company:deal.company,contact:deal.contact,
    value:deal.value,stage:deal.stage==='won'?'new':deal.stage,close:'',owner:deal.owner,priority:deal.priority,notes:''};
  return stages.some(s=>s.id===stage) ? {stage} : {};
}

export function pipelineSlice(rows, filters){
  const byStage=Object.fromEntries(stages.map(s=>[s.id,[]]));
  const matched=sortedDeals(ownershipFilter(matching(rows,filters.query,''),filters.owner,filters.priority),filters.sort);
  for(const row of matched) byStage[row.stage].push(row);
  return {byStage,shown:filters.stage?byStage[filters.stage]:matched};
}
export function findTasks(tasks, deals, query){
  const text=query.trim().toLocaleLowerCase();
  if(!text)return tasks;
  const byId=new Map(deals.map(deal=>[deal.id,deal]));
  return tasks.filter(task=>{
    const deal=byId.get(task.dealId);
    return [task.name,deal?.name,deal?.company,deal?.contact].some(v=>v?.toLocaleLowerCase().includes(text));
  });
}
export function reverseBulkMove(rows, originals, movedTo){
  let restored=0;
  const updated=rows.map(row=>{
    const previous=originals.get(row.id);
    if(!previous||row.stage!==movedTo) return row;
    restored++;
    return {...row,stage:previous};
  });
  return {rows:updated,restored};
}
export function contactPortfolio(deals){
  const byContact=new Map();
  for(const deal of deals){
    const name=deal.contact.trim();
    const key=name.toLocaleLowerCase();
    const item=byContact.get(key)??{name,open:0,closed:0};
    if(deal.stage==='won')item.closed++;
    else item.open++;
    byContact.set(key,item);
  }
  return [...byContact.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
