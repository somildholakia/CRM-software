import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,metrics,matching,validDeal,stageLabel} from './domain.mjs';

test('seed metrics distinguish open from won and reconcile with stage totals',()=>{
  assert.deepEqual(metrics(seed().deals),{open:7,won:2,pipeline:87700,wonValue:22400,proposal:2,proposalValue:38000});
});
test('search is trimmed, case-insensitive, and composable with stage filters',()=>{
  const rows=seed().deals;
  assert.equal(matching(rows,'  NORA ','proposal')[0].name,'Commerce rebuild');
  assert.equal(matching(rows,'Nora','new').length,0);
  assert.equal(matching(rows,'thistle','')[0].contact,'Ari Patel');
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
  assert.equal(seed().activity.length,3);
});
