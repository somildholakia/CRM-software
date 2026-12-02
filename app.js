import {stages,seed,metrics,matching,stageLabel,sum,validDeal,delaySafeMoney,sortedDeals,pipelinePriority} from './domain.mjs';

const $ = id => document.getElementById(id);
const form = $('deal-form'), editor = $('editor'), confirm = $('confirm');
const storageKey='dyvona.relay.crm.v1';
const maxDeals=250;
const money = value => delaySafeMoney.format(value);
const dates = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const activityDates = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'});
const escape = s => String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const initial = name => name.trim().split(/\s+/).slice(0,2).map(word=>[...word][0]||'').join('').toUpperCase();
const id = () => globalThis.crypto?.randomUUID?.() ?? 'nl-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const integer = new Intl.NumberFormat('en-US');
let layout = 'board';
try { if (localStorage.getItem(storageKey+'.layout')==='table') layout='table'; } catch {}

let state = seed(), storageAvailable = true, active = null, confirmation = null, toastTimer;
try {
  const raw = localStorage.getItem(storageKey);
  if (raw) {
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.deals)&&saved.deals.length<=maxDeals&&saved.deals.every(d=>d&&validDeal(d)&&typeof d.id==='string')&&new Set(saved.deals.map(d=>d.id)).size===saved.deals.length
        &&Array.isArray(saved.activity)&&saved.activity.length<=100&&saved.activity.every(a=>a&&typeof a.id==='string'&&typeof a.summary==='string'&&typeof a.detail==='string'&&Number.isFinite(Date.parse(a.time)))) state = saved;
  }
  localStorage.setItem(storageKey,JSON.stringify(state));
} catch {
  try { localStorage.setItem(storageKey,JSON.stringify(state)); } catch { storageAvailable=false; }
}
if (!storageAvailable) document.querySelector('.sidefoot p').textContent='Fictional records. Storage unavailable; changes reset on refresh.';
$('stage').insertAdjacentHTML('beforeend',stages.map(s=>'<option value="'+s.id+'">'+s.label+'</option>').join(''));
$('edit-stage').innerHTML=stages.map(s=>'<option value="'+s.id+'">'+s.label+'</option>').join('');

function notify(message){
  $('toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>$('toast').textContent='',3700);
}
function persist(message){
  try { localStorage.setItem(storageKey,JSON.stringify(state)); } catch { storageAvailable=false; }
  render();
  notify(message+(storageAvailable?'':' Changes are temporary.'));
}
function card(deal){
  const {name,company,value,contact,close,id} = deal;
  return `<article class="deal"><button class="deal-name" type="button" data-edit="${escape(id)}">${escape(name)}</button><p class="company">${escape(company)}</p><div class="value">${money(value)}</div><div class="deal-foot"><span class="initial" aria-hidden="true">${escape(initial(contact))}</span><span>${escape(contact)}${close?' · '+dates.format(new Date(close)):''}</span></div></article>`;
}
function metric(label,value,description,glyph){
  return `<article class="metric"><span class="label"><span class="glyph" aria-hidden="true">${glyph}</span>${label}</span><strong>${value}</strong><small>${description}</small></article>`;
}
function renderPipeline(query){
  const stage = $('stage').value, rows = sortedDeals(matching(state.deals,query,stage),$('sort').value), totals=metrics(state.deals);
  $('metrics').innerHTML=[
    metric('Open pipeline',money(totals.pipeline),'Across active stages','$'),
    metric('Active deals',integer.format(totals.open),'Excludes closed deals','▥'),
    metric('In proposal',money(totals.proposalValue),totals.proposal+' in proposal','▤'),
    metric('Closed won',money(totals.wonValue),totals.won+' deals won','✓')
  ].join('');
  const priority=pipelinePriority(state.deals);
  $('attention').innerHTML=priority.kind==='proposal'
    ? `<div class="attention-copy"><span class="attention-badge" aria-hidden="true">◈</span><p><strong>Top proposal</strong> ${escape(priority.row.company)} · ${money(priority.row.value)} potential revenue</p></div><button class="text-button" id="priority-open" type="button">Open deal</button>`
    : '<div class="attention-copy"><span class="attention-badge" aria-hidden="true">◈</span><p><strong>Proposal watch</strong> Move a deal to Proposal to see it here.</p></div>';
  $('priority-open')?.addEventListener('click',()=>openEditor(priority.row));
  $('results').textContent=rows.length+' '+(rows.length===1?'deal':'deals');
  document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===layout)));
  if (layout==='table') {
    $('view').innerHTML=`<div class="sheet deal-table" role="region" aria-label="Deal list" tabindex="0"><table><thead><tr><th scope="col">Deal</th><th scope="col">Company</th><th scope="col">Stage</th><th scope="col">Contact</th><th scope="col">Value</th><th scope="col">Expected close</th></tr></thead><tbody>${rows.map(d=>`<tr><td><button type="button" class="deal-name" data-edit="${escape(d.id)}">${escape(d.name)}</button></td><td>${escape(d.company)}</td><td><span class="stage-chip">${stageLabel(d.stage)}</span></td><td>${escape(d.contact)}</td><td>${money(d.value)}</td><td>${d.close?dates.format(new Date(d.close)):'Not set'}</td></tr>`).join('')||'<tr><td colspan="6">No matching deals.</td></tr>'}</tbody></table></div>`;
    return;
  }
  $('view').innerHTML='<div class="board" aria-label="Deal stages">'+stages.filter(s=>!stage||stage===s.id).map(s=>{
    const cards=rows.filter(d=>d.stage===s.id);
    return `<section class="column" data-stage="${s.id}" aria-label="${s.label}"><header class="lane-head"><h2><span aria-hidden="true"></span>${s.label}</h2><span class="count" aria-label="${cards.length} deals">${cards.length}</span><p>${money(sum(cards))}</p></header>${cards.map(card).join('')||'<p class="empty">No matching deals in this stage.</p>'}</section>`;
  }).join('')+'</div>';
}
function renderContacts(query){
  const groups = new Map();
  for(const deal of matching(state.deals,query,'')){
    const key = JSON.stringify([deal.contact.toLowerCase(),deal.company.toLowerCase()]);
    if(!groups.has(key)) groups.set(key,{name:deal.contact,company:deal.company,deals:[]});
    groups.get(key).deals.push(deal);
  }
  const rows=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name));
  $('results').textContent=rows.length+' '+(rows.length===1?'contact':'contacts');
  $('view').innerHTML=`<div class="sheet" role="region" aria-label="Contacts table" tabindex="0"><table><thead><tr><th scope="col">Contact</th><th scope="col">Company</th><th scope="col">Deals</th><th scope="col">Total value</th></tr></thead><tbody>${rows.map(row=>`<tr><td><div class="contact"><span class="initial" aria-hidden="true">${escape(initial(row.name))}</span>${escape(row.name)}</div></td><td>${escape(row.company)}</td><td>${row.deals.length}</td><td>${money(sum(row.deals))}</td></tr>`).join('')||'<tr><td colspan="4">No matching contacts.</td></tr>'}</tbody></table></div>`;
}
function renderActivity(){
  $('view').innerHTML=`<div class="sheet"><ul class="activity">${state.activity.map(a=>`<li><span class="initial" aria-hidden="true">◷</span><div><p>${escape(a.summary)}</p><time datetime="${escape(a.time)}">${escape(activityDates.format(new Date(a.time)))}</time><span> · </span><small>${escape(a.detail)}</small></div></li>`).join('')||'<li>No activity yet.</li>'}</ul></div>`;
}
const pages={pipeline:['Pipeline','A clear view of every relationship, from first touch to signed deal.'],contacts:['Contacts','See the people behind every sales opportunity.'],activity:['Activity','Follow the latest changes to this workspace.']};
let lastPage;
function render(){
  const hash = location.hash.slice(1), page = Object.hasOwn(pages,hash)?hash:'pipeline';
  const [title,sub]=pages[page];
  const changed=lastPage!==page;
  if(changed && lastPage){ $('query').value=''; $('stage').value=''; }
  lastPage=page;
  $('crumb').textContent=title; $('page-title').textContent=title; $('subtitle').textContent=sub;
  document.querySelectorAll('[data-page]').forEach(a=>{
    if(a.dataset.page===page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('add').hidden=page!=='pipeline';
  $('metrics').hidden=page!=='pipeline';
  for (const elementId of ['attention','sort-wrap','switcher']) $(elementId).hidden=page!=='pipeline';
  $('controls').hidden=page==='activity';
  $('stage').parentElement.hidden=page!=='pipeline';
  $('query').placeholder=page==='contacts'?'Search contacts or companies':'Search deals or contacts';
  $('query').setAttribute('aria-label',$('query').placeholder);
  if(page==='pipeline') renderPipeline($('query').value);
  else if(page==='contacts') renderContacts($('query').value);
  else renderActivity();
}
function openEditor(deal){
  if(!deal&&state.deals.length>=maxDeals){ notify('Demo limit reached. Delete a deal or reset the demo to continue.'); return; }
  active=deal?.id ?? null;
  form.reset();
  for(const field of form.querySelectorAll('input')) field.setCustomValidity('');
  $('edit-title').textContent=deal?'Edit deal':'New deal';
  $('remove').hidden=!deal;
  if(deal) for(const field of ['name','company','contact','value','stage','close']) form.elements.namedItem(field).value=deal[field];
  editor.showModal();
}
function log(summary,detail){
  state.activity.unshift({id:id(),summary,detail,time:new Date().toISOString()});
  state.activity=state.activity.slice(0,100);
}
function ask(title,detail,label,action){
  confirmation=action;
  $('confirm-title').textContent=title;
  $('confirm-detail').textContent=detail;
  $('confirm-action').textContent=label;
  confirm.returnValue='';
  confirm.showModal();
}

form.addEventListener('submit',event=>{
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  for(const key of ['name','company','contact']) {
    const field=form.elements.namedItem(key);
    field.setCustomValidity(data[key].trim()?'':'Enter a value other than spaces.');
    if(!field.reportValidity()) return;
  }
  const deal={...data,name:data.name.trim(),company:data.company.trim(),contact:data.contact.trim(),value:Number(data.value),id:active??id()};
  if(!validDeal(deal)) { notify('Check the deal details.'); return; }
  const old=state.deals.find(d=>d.id===active);
  if(old) state.deals=state.deals.map(d=>d.id===deal.id?deal:d);
  else state.deals.unshift(deal);
  log(old?(old.stage!==deal.stage?'Moved '+deal.name+' to '+stageLabel(deal.stage):'Updated '+deal.name):'Added '+deal.name,deal.company+' • '+money(deal.value));
  editor.close();
  const visible = matching(state.deals,$('query').value,$('stage').value).some(d=>d.id===deal.id);
  persist((old?'Deal updated.':'Deal created.')+(visible?'':' It’s hidden by the current filters.'));
  const moved = [...$('view').querySelectorAll('[data-edit]')].find(button=>button.dataset.edit===deal.id);
  (moved||$('query')).focus({preventScroll:true});
});
form.addEventListener('input',event=>event.target.setCustomValidity?.(''));
$('add').addEventListener('click',()=>openEditor());
$('remove').addEventListener('click',()=>{
  const deal=state.deals.find(d=>d.id===active);
  if(!deal) return;
  ask('Delete this deal?','This removes '+deal.name+' from your demo pipeline.','Delete deal',()=>{
    state.deals=state.deals.filter(d=>d.id!==deal.id);
    log('Deleted '+deal.name,deal.company);
    editor.close();
    persist('Deal deleted.');
    $('query').focus({preventScroll:true});
  });
});
$('reset').addEventListener('click',()=>ask('Reset demo data?','All local edits will be replaced by the original sample data.','Reset demo',()=>{
  state=seed(); $('query').value=''; $('stage').value=''; $('sort').value='board'; layout='board';
  try { localStorage.removeItem(storageKey+'.layout'); } catch {}
  persist('Demo restored.');
}));
confirm.addEventListener('close',()=>{
  const action=confirmation; confirmation=null;
  if(confirm.returnValue==='confirm') action?.();
});
$('view').addEventListener('click',event=>{
  const button=event.target.closest('[data-edit]');
  if(button) {
    const deal=state.deals.find(d=>d.id===button.dataset.edit);
    if(deal) openEditor(deal);
  }
});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
$('query').addEventListener('input',render); $('stage').addEventListener('change',render); $('sort').addEventListener('change',render);
$('switcher').addEventListener('click',event=>{
  const button=event.target.closest('[data-layout]');
  if(!button||button.dataset.layout===layout) return;
  layout=button.dataset.layout;
  try { localStorage.setItem(storageKey+'.layout',layout); } catch {}
  render();
});
window.addEventListener('hashchange',render);
render();
