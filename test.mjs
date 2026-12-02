import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,metrics,matching,validDeal,stageLabel} from './domain.mjs';

test('seed metrics distinguish open from won and reconcile with stage totals',()=>{
  assert.deepEqual(metrics(seed().deals),{open:15,won:5,pipeline:163900,wonValue:42500,proposal:5,proposalValue:77200});
});
test('search is trimmed, case-insensitive, and composable with stage filters',()=>{
  const rows=seed().deals;
  assert.equal(matching(rows,'  NORA ','proposal')[0].name,'Commerce rebuild');
  assert.equal(matching(rows,'Nora','new').length,0);
  assert.equal(matching(rows,'thistle','')[0].contact,'Ari Patel');
  assert.deepEqual(matching(rows,'Orchid Supply','').map(d=>d.id),['d04','d10','d15']);
});
test('deal validation rejects blank fields, invalid stages, impossible dates and invalid amounts',()=>{
  const deal=seed().deals[0];
  assert.ok(validDeal(deal));
  for(const update of [{name:'  '},{stage:'x'},{value:-1},{value:1.01},{value:1e9},{close:'2027-02-30'},{close:'2027-13-30'}]){
    assert.equal(validDeal({...deal,...update}),false);
  }
  assert.equal(stageLabel('won'),'Closed won');
});
test('reset gives a fresh and unchanged copy',()=>{
  const data=seed();
  data.deals[0].name='Changed';
  data.activity.pop();
  assert.equal(seed().deals[0].name,'Brand rollout');
  assert.equal(seed().activity.length,10);
});

test('sorting is stable for ties, leaves display rows intact and puts unknown dates last',async()=>{
  const {sortedDeals}=await import('./domain.mjs');
  const rows=seed().deals;
  assert.equal(sortedDeals(rows,'value')[0].name,'Commerce rebuild');
  assert.equal(rows[0].name,'Brand rollout');
  const undated={...rows[0],close:''};
  assert.equal(sortedDeals([undated,rows[1]],'close').at(-1),undated);
});
test('priority is highest-value proposal and falls back cleanly',async()=>{
  const {pipelinePriority}=await import('./domain.mjs');
  assert.equal(pipelinePriority(seed().deals).row.name,'Commerce rebuild');
  assert.deepEqual(pipelinePriority([{...seed().deals[0],stage:'won'}]),{kind:'none'});
});
