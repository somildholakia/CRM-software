import { extraDeals, extraActivity } from './sample-content.mjs';

export const stages = [
  { id: 'new', label: 'New leads', color: '#6859d8' },
  { id: 'qualified', label: 'Qualified', color: '#2586bb' },
  { id: 'proposal', label: 'Proposal', color: '#c9831c' },
  { id: 'won', label: 'Closed won', color: '#2b976b' }
];

const deals = [
  ['d01','Brand rollout','Harbor & Finch','Leah Kim',8400,'new','2027-01-21'],
  ['d02','Site migration','Fernwell Studio','Jacob Lane',6200,'new','2027-01-27'],
  ['d03','Campaign microsite','Commonfield','Ira Bell',4500,'new','2027-01-29'],
  ['d04','Operations portal','Orchid Supply','Maya Chen',18600,'qualified','2027-02-04'],
  ['d05','Partner dashboard','Bramble Works','Owen Reed',12000,'qualified','2027-02-09'],
  ['d06','Commerce rebuild','Fieldwork Goods','Nora Mills',22400,'proposal','2027-02-14'],
  ['d07','Customer onboarding','Thistle Labs','Ari Patel',15600,'proposal','2027-02-19'],
  ['d08','Research hub','Copper & Row','Sana Ellis',12800,'won','2026-11-28'],
  ['d09','Service booking','Alder Union','Theo Flores',9600,'won','2026-11-30'],
  ...extraDeals
].map(([id,name,company,contact,value,stage,close])=>({id,name,company,contact,value,stage,close}));

export function seed(){
  return { deals: deals.map(deal => ({...deal})), activity: [
    {id:'a1', summary:'Closed Service booking', detail:'Alder Union • $9,600', time:'2026-11-30T10:00:00Z'},
    {id:'a2', summary:'Moved Commerce rebuild to Proposal', detail:'Fieldwork Goods', time:'2026-11-29T12:00:00Z'},
    {id:'a3', summary:'Added Brand rollout', detail:'Harbor & Finch', time:'2026-11-27T11:00:00Z'},
    ...extraActivity.map(([id,summary,detail,time])=>({id, summary, detail, time, type:'deal'})),
  ].sort((a,b)=>b.time.localeCompare(a.time))};
}
export const delaySafeMoney = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
export const sum = rows => rows.reduce((total,d)=>total+d.value,0);
export function metrics(rows){
  const open = rows.filter(d=>d.stage!=='won'), won = rows.filter(d=>d.stage==='won');
  const proposal = rows.filter(d=>d.stage==='proposal');
  return {open:open.length, won:won.length, pipeline:sum(open), wonValue:sum(won), proposal:proposal.length, proposalValue:sum(proposal)};
}
export function matching(rows,query,stage){
  const q=query.trim().toLocaleLowerCase();
  return rows.filter(d=>(!stage||d.stage===stage)&&[d.name,d.company,d.contact].some(s=>s.toLocaleLowerCase().includes(q)));
}
export const stageLabel = id => stages.find(s=>s.id===id)?.label ?? 'Unknown stage';
export function validDeal(d){
  return !!d && [d.name,d.company,d.contact].every(s=>typeof s==='string'&&s.trim().length>0)
    && d.name.length<=70 && d.company.length<=55 && d.contact.length<=60
    && Number.isSafeInteger(d.value) && d.value>=0 && d.value<=999999999
    && stages.some(s=>s.id===d.stage)
    && typeof d.close==='string' && (!d.close || (/^\d{4}-\d{2}-\d{2}$/.test(d.close)&&Number.isFinite(Date.parse(d.close))&&new Date(d.close).toISOString().slice(0,10)===d.close));
}

export function sortedDeals(rows,criterion){
  if(criterion==='value') return [...rows].sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));
  if(criterion==='close') return [...rows].sort((a,b)=>(a.close||'9999').localeCompare(b.close||'9999')||a.name.localeCompare(b.name));
  return rows;
}
export function pipelinePriority(rows){
  const proposals=rows.filter(r=>r.stage==='proposal');
  return proposals.length ? {kind:'proposal',row:sortedDeals(proposals,'value')[0]} : {kind:'none'};
}
