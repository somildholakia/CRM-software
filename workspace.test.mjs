import test from 'node:test';
import assert from 'node:assert/strict';
import { seed } from './domain.mjs';
import { seedWorkspace, localDay, dateAfter, validTask, validView, validateWorkspace, readStored,
  serializeWorkspace, parseWorkspace, ownershipFilter, taskGroups, aggregateCompanies, pipelineAnalytics, applyBulkMove } from './workspace.mjs';
const fixture=()=>seedWorkspace(seed(),new Date(2026,11,2,8,0));
test('fresh fixture has assigned deals, a linked today task and valid integrity',()=>{
  const state=fixture(); assert.ok(validateWorkspace(state)); assert.equal(state.tasks[0].due,'2026-12-02');
  assert.equal(ownershipFilter(state.deals,'Alex Morgan','High').length,3);
});
test('previous browser data migrates without losing or inventing deals',()=>{
  const old=seed(), upgraded=readStored(old,fixture());
  assert.deepEqual(upgraded.deals.map(d=>d.id),old.deals.map(d=>d.id));
  assert.equal(upgraded.deals[0].owner,'');
});
test('view validation rejects impossible priorities and oversized names',()=>{
  const view={id:'v1',name:'VIP list',query:'',stage:'new',owner:'unassigned',priority:'High',sort:'close',layout:'table'};
  assert.ok(validView(view)); assert.ok(!validView({...view,priority:'low'})); assert.ok(!validView({...view,name:'x'.repeat(33)}));
});
test('follow-ups sort by local due date, and completed work is excluded from reminders',()=>{
  const state=fixture(), now=new Date(2026,11,2,23,0);
  const groups=taskGroups(state.tasks,localDay(now));
  assert.deepEqual(groups.today.map(t=>t.id),['t1','t7']); assert.deepEqual(groups.upcoming.map(t=>t.id),['t5','t2','t8','t6','t9','t10']);
  assert.equal(groups.overdue.length,1); assert.equal(groups.complete.length,3); assert.equal(dateAfter(30,now),'2027-01-01');
  assert.ok(!validTask({...state.tasks[0],due:'2027-02-29'}));
});
test('company aggregation is case insensitive and keeps distinct contacts',()=>{
  const first=fixture().deals[0], other={...first,company:first.company.toUpperCase(),contact:'Second Person',value:200};
  const company=aggregateCompanies([first,other])[0];
  assert.equal(company.contactCount,2); assert.equal(company.open,8600);
});
test('forecast is weighted across open deals and separates won',()=>{
  const result=pipelineAnalytics(fixture().deals);
  assert.equal(result.total,163900); assert.equal(result.weighted,83239); assert.equal(result.byStage.at(-1).value,42500);
});
test('bulk updates only selected deals, does not mutate and validates stage',()=>{
  const original=fixture().deals, ids=new Set(['d01','d02']);
  const result=applyBulkMove(original,ids,'proposal');
  assert.equal(result.changed,2); assert.equal(result.rows[0].stage,'proposal'); assert.equal(original[0].stage,'new');
  assert.equal(applyBulkMove(original,ids,'bogus').changed,0);
});
test('backup round-trip preserves every record and rejects malformed or dangling records',()=>{
  const state=fixture(); assert.deepEqual(parseWorkspace(serializeWorkspace(state)),state);
  assert.throws(()=>parseWorkspace('oops'),/not valid JSON/);
  assert.throws(()=>parseWorkspace(serializeWorkspace({...state,tasks:[{...state.tasks[0],dealId:'missing'}]})),/not a valid/);
  assert.throws(()=>parseWorkspace(serializeWorkspace({...state,deals:[state.deals[0],state.deals[0]],tasks:[]})),/not a valid/);
  assert.throws(()=>parseWorkspace('x'.repeat(512001)),/smaller than/);
});

test('CSV escapes quotes and spreadsheet formula prefixes without exporting deal notes',async()=>{
  const {pipelineCsv}=await import('./workspace.mjs');
  const deal={...fixture().deals[0],name:' =SUM(A1)',company:'Quoted "co", Inc.',contact:'@Example',notes:'This is private'};
  const result=pipelineCsv([deal]);
  assert.ok(result.includes(`"' =SUM(A1)"`));
  assert.ok(result.includes(`"Quoted ""co"", Inc."`));
  assert.ok(result.includes(`"'@Example"`));
  assert.ok(!result.includes('This is private'));
});
test('lane preset sets only the requested stage and copying won deals clears old status, date, notes and id',async()=>{
  const {dealDraft}=await import('./workspace.mjs');
  assert.deepEqual(dealDraft(null,'proposal'),{stage:'proposal'});
  assert.deepEqual(dealDraft(null,'invalid'),{});
  const source={...fixture().deals.at(-1),notes:'Old notes'};
  const draft=dealDraft(source);
  assert.equal(draft.stage,'new'); assert.equal(draft.close,''); assert.equal(draft.notes,''); assert.equal(draft.id,undefined);
  assert.match(draft.name, / \(copy\)$/); assert.equal(source.stage,'won');
});


test('new sample stories span stages, contacts, followups and starter saved views coherently',()=>{
  const state=fixture();
  assert.equal(state.deals.length,20);
  assert.equal(state.tasks.length,12);
  assert.equal(state.views.length,2);
  assert.ok(state.deals.every(d=>d.notes.length>=85));
  const orchid=aggregateCompanies(state.deals).find(c=>c.name==='Orchid Supply');
  assert.equal(orchid.contactCount,2);
  assert.deepEqual(orchid.deals.map(d=>d.stage),['qualified','new','proposal']);
  const scope=state.tasks.find(t=>t.dealId==='d15');
  assert.equal(scope.name,'Confirm weekly export columns with Maya');
  assert.ok(state.activity.every((a,i)=>i===0||a.time<=state.activity[i-1].time));
});
test('the expanded examples do not overwrite an existing valid local workspace',()=>{
  const existing=fixture();
  const savedDeal={...existing.deals[0],name:'Changed locally',notes:'Retain this edit.'};
  const saved={deals:[savedDeal],tasks:[],activity:[],views:[]};
  assert.equal(readStored(saved,existing),saved);
  assert.equal(readStored(saved,existing).deals[0].notes,'Retain this edit.');
});
