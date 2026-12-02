import {stages,seed,metrics,matching,stageLabel,sum,delaySafeMoney,pipelinePriority} from './domain.mjs';
import {owners, limits, localDay, seedWorkspace, readStored, validExtendedDeal, validTask, validView,
  serializeWorkspace, parseWorkspace, taskGroups, aggregateCompanies, pipelineAnalytics, applyBulkMove, pipelineCsv, dealDraft, pipelineSlice, findTasks, reverseBulkMove, contactPortfolio, validateWorkspace} from './workspace.mjs';

const $ = id => document.getElementById(id);
const form = $('deal-form'), editor = $('editor'), confirm = $('confirm');
const storageKey='dyvona.relay.crm.v1';
const fresh = () => seedWorkspace(seed());
const selected = new Set();
let shownRows=[], lastStored=null, deferredStorage=undefined, pendingUndo=null, queryFrame=0;
let summaryDeals=null, shownViews='';
const dialogStart=new Map();
let activeView='', activeTask=null, taskScope='open', companySelection='';
let pickedLane='new', mobileFilters=false;
const phone=window.matchMedia('(max-width:610px)');
const dealFields=['name','company','contact','value','stage','close','owner','priority','notes'];
const money = value => delaySafeMoney.format(value);
const dates = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const activityDates = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'});
const escape = s => String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const initial = name => name.trim().split(/\s+/).slice(0,2).map(word=>[...word][0]||'').join('').toUpperCase();
const id = () => globalThis.crypto?.randomUUID?.() ?? 'nl-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const integer = new Intl.NumberFormat('en-US');
let layout = 'board';
try { if (localStorage.getItem(storageKey+'.layout')==='table') layout='table'; } catch {}

let state = fresh(), storageAvailable = true, active = null, confirmation = null, toastTimer;
try {
  const raw = localStorage.getItem(storageKey);
  if (raw) {
    try { state = readStored(JSON.parse(raw), state); } catch {}
  }
  lastStored=JSON.stringify(state);
  if(raw!==lastStored) localStorage.setItem(storageKey,lastStored);
} catch { storageAvailable=false; }
if (!storageAvailable) document.querySelector('.sidefoot p').textContent='Fictional records. Storage unavailable; changes reset on refresh.';
$('stage').insertAdjacentHTML('beforeend',stages.map(s=>'<option value="'+s.id+'">'+s.label+'</option>').join(''));
$('edit-stage').innerHTML=$('bulk-stage').innerHTML=stages.map(s=>'<option value="'+s.id+'">'+s.label+'</option>').join('');
for (const target of ['edit-owner','owner-filter']) $(target).insertAdjacentHTML('beforeend',owners.map(o=>`<option>${o}</option>`).join(''));
const q = () => $('query').value;
const filters = () => ({query:q(),stage:$('stage').value,owner:$('owner-filter').value,priority:$('priority-filter').value,sort:$('sort').value});
const rowsNow = () => pipelineSlice(state.deals,filters()).shown;
const allDialogs = () => [...document.querySelectorAll('dialog')];
function hasModal(){ return allDialogs().some(d=>d.open); }
function dismissConcurrent(){
  for(const notice of document.querySelectorAll('[data-concurrent]')) notice.hidden=true;
}
function notifyConcurrent(){
  const text='Relay changed in another tab. Your draft is still here. Close this dialog to load the latest records before saving again.';
  for(const notice of document.querySelectorAll('dialog[open] [data-concurrent]')){
    notice.textContent=text;
    notice.hidden=false;
  }
}
function receiveWorkspace(raw){
  if(typeof raw!=='string'||raw===lastStored) return false;
  let latest;
  try { latest=JSON.parse(raw); if(!validateWorkspace(latest))return false; } catch {return false;}
  if(hasModal()){
    deferredStorage=raw;
    notifyConcurrent();
    return true;
  }
  state=latest; lastStored=raw; deferredStorage=undefined; pendingUndo=null; selected.clear(); dismissConcurrent();
  render();
  notify('Workspace refreshed from another tab.');
  return true;
}
function readyToWrite(){
  if(!storageAvailable)return true;
  let raw;
  try { raw=localStorage.getItem(storageKey); } catch { return true; }
  if(raw===lastStored||raw===null) return true;
  return !receiveWorkspace(raw);
}
function refreshBulk(){
  $('bulk-tools').hidden=layout!=='table'||selected.size===0||lastPage!=='pipeline';
  $('bulk-count').textContent=selected.size+' selected';
  const target=$('bulk-stage').value;
  $('bulk-move').disabled=selected.size===0||!shownRows.some(d=>selected.has(d.id)&&d.stage!==target);
  const all=$('select-shown');
  if(all){
    all.checked=shownRows.length>0&&shownRows.length===selected.size;
    all.indeterminate=selected.size>0&&selected.size<shownRows.length;
  }
}
function viewSelect(){
  const markup='<option value="">Unsaved view</option>'+state.views.map(v=>`<option value="${escape(v.id)}">${escape(v.name)}</option>`).join('');
  if(markup!==shownViews){ $('saved-views').innerHTML=markup; shownViews=markup; }
  $('saved-views').value=activeView;
  $('remove-view').hidden=!activeView;
}
function resetFilters(){
  for (const key of ['query','stage','owner-filter','priority-filter']) $(key).value='';
  $('sort').value='board'; layout='board'; activeView=''; selected.clear(); pickedLane='new'; mobileFilters=false;
  try { localStorage.removeItem(storageKey+'.layout'); } catch {}
}
function keepLayout(){
  try { localStorage.setItem(storageKey+'.layout',layout); } catch {}
}

function notify(message, undo=null){
  pendingUndo=undo;
  $('toast-message').textContent=message;
  $('undo-stage').hidden=!undo;
  $('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{
    if(document.activeElement===$('undo-stage')){
      (lastPage==='pipeline'?$('query'):$('page-title')).focus({preventScroll:true});
    }
    pendingUndo=null; $('undo-stage').hidden=true; $('toast-message').textContent=''; $('toast').hidden=true;
  },undo?12000:3700);
}
$('toast').hidden=true;
function persist(message,undo=null){
  try {
    const raw=JSON.stringify(state);
    localStorage.setItem(storageKey,raw);
    lastStored=raw;
  } catch { storageAvailable=false; }
  render();
  notify(message+(storageAvailable?'':' Changes are temporary.'),undo);
}
function card(deal){
  const {name,company,value,contact,close,id} = deal;
  return `<article class="deal"><button class="deal-name" type="button" data-edit="${escape(id)}">${escape(name)}</button><p class="company">${escape(company)}</p><div class="deal-amount"><span class="value">${money(value)}</span>${deal.priority==='High'?'<span class="priority-tag">High</span>':''}</div><div class="deal-foot"><span class="initial" aria-hidden="true">${escape(initial(contact))}</span><span>${escape(contact)}${close?' · '+dates.format(new Date(close)):''}</span></div>${deal.owner?`<span class="record-owner">Owner: ${escape(deal.owner)}</span>` : ''}</article>`;
}
function metric(label,value,description,glyph){
  return `<article class="metric"><span class="label"><span class="glyph" aria-hidden="true">${glyph}</span>${label}</span><strong>${value}</strong><small>${description}</small></article>`;
}
function renderPipeline(){
  const activeFilters=filters(), stage=activeFilters.stage;
  const {shown:rows,byStage}=pipelineSlice(state.deals,activeFilters);
  shownRows=rows;
  const mobileBoard=phone.matches&&layout==='board';
  const rankedLanes=stages.filter(s=>!stage||stage===s.id);
  if (stage) pickedLane=stage;
  else if (!rankedLanes.some(s=>s.id===pickedLane)) pickedLane='new';
  $('stage-wrap').hidden=mobileBoard;
  $('mobile-stages').hidden=!mobileBoard;
  $('mobile-stages').innerHTML=mobileBoard?stages.map(s=>{
    const count=byStage[s.id].length;
    return `<button type="button" class="lane-chip" data-lane="${s.id}" aria-pressed="${pickedLane===s.id}" tabindex="${pickedLane===s.id?0:-1}"><span>${s.label}</span><strong>${count}</strong></button>`;
  }).join(''):'';
  $('advanced').dataset.expanded=String(mobileFilters);
  $('mobile-filters').setAttribute('aria-expanded',String(mobileFilters));
  const enabledFilters=['owner-filter','priority-filter'].filter(key=>$(key).value).length;
  $('mobile-filters').textContent=mobileFilters?'Hide filters':enabledFilters?'More filters ('+enabledFilters+')':'More filters';
  $('export-csv').disabled=rows.length===0;
  const display=[activeFilters.query.trim()?'Search: '+activeFilters.query.trim():'',stage?stageLabel(stage):'',
    activeFilters.owner==='unassigned'?'Unassigned':activeFilters.owner,activeFilters.priority?'Priority: '+activeFilters.priority:''].filter(Boolean);
  $('filter-guide').hidden=!display.length;
  $('filter-summary').textContent=display.join(' · ');
  const laneText=mobileBoard?stageLabel(pickedLane)+': '+byStage[pickedLane].length+' matching deals':'';
  if($('lane-status').textContent!==laneText)$('lane-status').textContent=laneText;
  const rowIds = new Set(rows.map(d=>d.id));
  for(const id of selected) if(!rowIds.has(id)) selected.delete(id);
  refreshBulk(); viewSelect();
  if(summaryDeals!==state.deals){
    summaryDeals=state.deals;
    const totals=metrics(state.deals);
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
  }
  $('results').textContent=rows.length+' '+(rows.length===1?'deal':'deals');
  document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===layout)));
  if (layout==='table') {
    $('view').innerHTML=`<div class="sheet deal-table" role="region" aria-label="Deal list" tabindex="0"><table><thead><tr><th scope="col"><input id="select-shown" type="checkbox" aria-label="Select all shown deals" ${rows.length?'':'disabled'}></th><th scope="col">Deal</th><th scope="col">Company</th><th scope="col">Stage</th><th scope="col">Owner</th><th scope="col">Priority</th><th scope="col">Value</th><th scope="col">Expected close</th></tr></thead><tbody>${rows.map(d=>`<tr><td><input type="checkbox" aria-label="Select ${escape(d.name)}" data-select="${escape(d.id)}" ${selected.has(d.id)?'checked':''}></td><td><button type="button" class="deal-name" data-edit="${escape(d.id)}">${escape(d.name)}</button></td><td>${escape(d.company)}</td><td><span class="stage-chip">${stageLabel(d.stage)}</span></td><td>${escape(d.owner||'Unassigned')}</td><td>${escape(d.priority)}</td><td>${money(d.value)}</td><td>${d.close?dates.format(new Date(d.close)):'Not set'}</td></tr>`).join('')||'<tr><td colspan="8">No matching deals.</td></tr>'}</tbody></table></div>`;
    refreshBulk();
    return;
  }
  $('view').innerHTML='<div class="board" aria-label="Deal stages">'+rankedLanes.filter(s=>!mobileBoard||s.id===pickedLane).map(s=>{
    const cards=byStage[s.id];
    return `<section class="column" data-stage="${s.id}" aria-label="${s.label}"><header class="lane-head"><h2><span aria-hidden="true"></span>${s.label}</h2><span class="count" aria-label="${cards.length} deals">${cards.length}</span><p>${money(sum(cards))}</p></header><button type="button" class="lane-add quiet" data-lane-add="${s.id}" aria-label="New deal in ${s.label}">＋ Add deal</button>${cards.map(card).join('')||'<p class="empty">No matching deals in this stage.</p>'}</section>`;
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
function renderCompanies(query){
  const groups=aggregateCompanies(state.deals).filter(c=>!query.trim()||matching(c.deals,query,'').length);
  const chosen=groups.find(c=>c.name===companySelection);
  $('results').textContent=groups.length+' '+(groups.length===1?'company':'companies');
  $('view').innerHTML=chosen
    ? `<section class="company-detail"><button class="quiet" type="button" data-company-back>All companies</button><h2>${escape(chosen.name)}</h2><p>${chosen.contactCount} contacts · ${money(chosen.open)} open pipeline · ${money(chosen.total-chosen.open)} closed won</p><div class="account-people" aria-label="Account contacts">${contactPortfolio(chosen.deals).map(person=>`<span class="person-chip"><strong>${escape(person.name)}</strong><small>${person.open} open · ${person.closed} won</small></span>`).join('')}</div><div class="company-deals">${chosen.deals.map(card).join('')}</div></section>`
    : '<div class="company-grid">'+(groups.map(c=>`<article class="company-card"><button type="button" data-company="${escape(c.name)}" class="deal-name">${escape(c.name)}</button><p>${c.contactCount} contacts · ${c.deals.length} deals</p><strong>${money(c.open)}</strong><small>Open pipeline</small></article>`).join('')||'<p>No matching companies.</p>')+'</div>';
}
function renderForecast(){
  const report=pipelineAnalytics(state.deals);
  const largest=Math.max(1,...report.byStage.map(b=>b.value));
  $('view').innerHTML=`<section class="forecast"><p class="eyebrow">PIPELINE FORECAST</p><h2>${money(report.weighted)}</h2><p>Weighted value out of ${money(report.total)} in open deals. These stage assumptions are illustrative, not a revenue prediction.</p><div class="forecast-bars">${report.byStage.map(b=>`<div><span><strong>${b.label}</strong> <small>${Math.round(b.weight*100)}% stage weight</small></span><meter min="0" max="${largest}" value="${b.value}" aria-label="${b.label} value">${money(b.value)}</meter><strong>${money(b.value)}</strong></div>`).join('')}</div></section>`;
}
function renderTasks(){
  const filtered=findTasks(state.tasks,state.deals,q()), groups=taskGroups(filtered,localDay());
  const keys=taskScope==='done'?['complete']:['overdue','today','upcoming'];
  const visibleCount=keys.reduce((count,key)=>count+groups[key].length,0);
  $('results').textContent=visibleCount+' '+(visibleCount===1?'task':'tasks');
  const names={overdue:'Overdue',today:'Due today',upcoming:'Upcoming',complete:'Completed'};
  $('view').innerHTML=`<div class="task-switch" role="group" aria-label="Task status"><button class="neutral" type="button" data-task-scope="open" aria-pressed="${taskScope==='open'}">Open tasks</button><button class="neutral" type="button" data-task-scope="done" aria-pressed="${taskScope==='done'}">Completed</button></div>`
    + keys.map(key=>`<section class="task-section"><h2>${names[key]} <span>${groups[key].length}</span></h2>${groups[key].length?'<ul>'+groups[key].map(t=>{
      const deal=state.deals.find(d=>d.id===t.dealId);
      return `<li><label class="task-check"><input type="checkbox" data-task-check="${escape(t.id)}" aria-label="${t.done?'Reopen':'Complete'} ${escape(t.name)}" ${t.done?'checked':''}></label><div><button class="deal-name task-name" data-task="${escape(t.id)}" type="button">${escape(t.name)}</button><button class="quiet task-link" type="button" data-edit="${escape(deal.id)}">${escape(deal.name)}</button></div><time datetime="${escape(t.due)}">${dates.format(new Date(t.due))}</time></li>`;
    }).join('')+'</ul>':'<p class="empty">No tasks in this group.</p>'}</section>`).join('');
}
function renderActivity(){
  $('view').innerHTML=`<div class="sheet"><ul class="activity">${state.activity.map(a=>`<li><span class="initial" aria-hidden="true">◷</span><div><p>${escape(a.summary)}</p><time datetime="${escape(a.time)}">${escape(activityDates.format(new Date(a.time)))}</time><span> · </span><small>${escape(a.detail)}</small></div></li>`).join('')||'<li>No activity yet.</li>'}</ul></div>`;
}
const pages={
 pipeline:['Pipeline','Follow the work from first conversation to closed deal.'],
 tasks:['Tasks','Keep follow-ups attached to the deals that need them.'],
 companies:['Companies','Explore the people and opportunities behind each account.'],
 contacts:['Contacts','See the people behind every sales opportunity.'],
 analytics:['Forecast','Compare open stages using clear, fixed probability assumptions.'],
 activity:['Activity','Follow the latest changes to this workspace.']
};
let lastPage;
function render(){
  const hash = location.hash.slice(1), page = Object.hasOwn(pages,hash)?hash:'pipeline';
  const [title,sub]=pages[page];
  const changed=lastPage!==page;
  if(changed && lastPage){ $('query').value=''; $('stage').value=''; $('owner-filter').value=''; $('priority-filter').value=''; activeView=''; selected.clear(); companySelection=''; }
  lastPage=page;
  $('crumb').textContent=title; $('page-title').textContent=title; $('subtitle').textContent=sub;
  document.querySelectorAll('[data-page]').forEach(a=>{
    if(a.dataset.page===page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  const due=taskGroups(state.tasks,localDay());
  const count=due.overdue.length+due.today.length;
  $('reminders').textContent=count?count+' '+(count===1?'follow-up':'follow-ups')+' due':'No follow-ups due';
  $('add').hidden=!['pipeline','tasks'].includes(page);
  $('add').innerHTML=page==='tasks'?'<span aria-hidden="true">＋</span> New task':'<span aria-hidden="true">＋</span> New deal';
  $('metrics').hidden=page!=='pipeline';
  for (const elementId of ['attention','sort-wrap','switcher','advanced']) $(elementId).hidden=page!=='pipeline';
  $('controls').hidden=!['pipeline','tasks','contacts','companies'].includes(page);
  if(page!=='pipeline') $('filter-guide').hidden=true;
  if(page!=='pipeline') { $('bulk-tools').hidden=true; $('mobile-stages').hidden=true; }
  $('mobile-filters').hidden=page!=='pipeline';
  $('stage-wrap').hidden=page!=='pipeline';
  $('query').placeholder=page==='tasks'?'Search tasks or related deals':page==='contacts'?'Search contacts or companies':page==='companies'?'Search companies or contacts':'Search deals or contacts';
  $('query').setAttribute('aria-label',$('query').placeholder);
  if(page==='pipeline') renderPipeline();
  else if(page==='contacts') renderContacts(q());
  else if(page==='companies') renderCompanies(q());
  else if(page==='analytics') renderForecast();
  else if(page==='tasks') renderTasks();
  else renderActivity();
}
function refreshNotes(){ $('notes-count').textContent=form.elements.namedItem('notes').value.length+' of 1000 characters'; }
function openEditor(deal,{draft,caption}={}){
  if(!deal&&state.deals.length>=limits.deals){ notify('Demo limit reached. Delete a deal or reset the demo to continue.'); return; }
  active=deal?.id ?? null;
  form.reset();
  for(const field of form.querySelectorAll('input')) field.setCustomValidity('');
  $('edit-title').textContent=caption||(deal?'Edit deal':'New deal');
  $('remove').hidden=$('duplicate').hidden=!deal;
  const source=deal||draft;
  if(source) for(const field of dealFields) if(Object.hasOwn(source,field)) form.elements.namedItem(field).value=source[field];
  refreshNotes();
  dismissConcurrent();
  editor.showModal();
  dialogStart.set(editor,formState(form));
}
function log(summary,detail,type='deal'){
  state.activity.unshift({id:id(),summary,detail,type,time:new Date().toISOString()});
  state.activity=state.activity.slice(0,limits.activity);
}
function formState(target){return JSON.stringify([...new FormData(target)]);}
function closeWithDraft(dialog,next){
  const target=dialog.querySelector('form');
  const changed=target&&dialogStart.has(dialog)&&formState(target)!==dialogStart.get(dialog);
  const close=()=>{dialog.close();next?.();};
  if(changed) ask('Discard unsaved changes?','Your edits in this form have not been saved.','Discard changes',close,false);
  else close();
}
function ask(title,detail,label,action,requiresCurrent=true){
  confirmation={action,requiresCurrent};
  $('confirm-title').textContent=title;
  $('confirm-detail').textContent=detail;
  $('confirm-action').textContent=label;
  confirm.returnValue='';
  confirm.showModal();
}

form.addEventListener('submit',event=>{
  event.preventDefault();
  if(!readyToWrite())return;
  const data = Object.fromEntries(new FormData(form));
  for(const key of ['name','company','contact']) {
    const field=form.elements.namedItem(key);
    field.setCustomValidity(data[key].trim()?'':'Enter a value other than spaces.');
    if(!field.reportValidity()) return;
  }
  const deal={...data,name:data.name.trim(),company:data.company.trim(),contact:data.contact.trim(),value:Number(data.value),id:active??id()};
  if(!validExtendedDeal(deal)) { notify('Check the deal details.'); return; }
  const old=state.deals.find(d=>d.id===active);
  if(old) state.deals=state.deals.map(d=>d.id===deal.id?deal:d);
  else state.deals=[deal,...state.deals];
  log(old?(old.stage!==deal.stage?'Moved '+deal.name+' to '+stageLabel(deal.stage):'Updated '+deal.name):'Added '+deal.name,deal.company+' • '+money(deal.value));
  editor.close();
  if(phone.matches&&layout==='board'&&!$('stage').value) pickedLane=deal.stage;
  const visible = lastPage!=='pipeline'||rowsNow().some(d=>d.id===deal.id);
  persist((old?'Deal updated.':'Deal created.')+(visible?'':' It’s hidden by the current filters.'));
  const moved = [...$('view').querySelectorAll('[data-edit]')].find(button=>button.dataset.edit===deal.id);
  (moved||(lastPage==='pipeline'?$('query'):$('page-title'))).focus({preventScroll:true});
});
form.addEventListener('input',event=>{ event.target.setCustomValidity?.(''); if(event.target.name==='notes') refreshNotes(); });
$('add').addEventListener('click',()=>lastPage==='tasks'?openTask():openEditor(undefined,{draft:dealDraft(null,phone.matches&&layout==='board'?pickedLane:$('stage').value)}));
$('duplicate').addEventListener('click',()=>{
  const source=state.deals.find(d=>d.id===active);
  if(!source)return;
  if(state.deals.length>=limits.deals){notify('Demo limit reached. Delete a deal before duplicating.');return;}
  closeWithDraft(editor,()=>openEditor(undefined,{draft:dealDraft(source),caption:'Duplicate deal'}));
});
$('remove').addEventListener('click',()=>{
  const deal=state.deals.find(d=>d.id===active);
  if(!deal) return;
  const linked=state.tasks.filter(t=>t.dealId===deal.id).length;
  ask('Delete this deal?','This removes '+deal.name+(linked?' and '+linked+' linked '+(linked===1?'task':'tasks'):'')+' from the demo workspace.','Delete deal',()=>{
    state.deals=state.deals.filter(d=>d.id!==deal.id);
    state.tasks=state.tasks.filter(t=>t.dealId!==deal.id); selected.delete(deal.id);
    log('Deleted '+deal.name,deal.company);
    editor.close();
    persist('Deal deleted.');
    (lastPage==='pipeline'?$('query'):$('page-title')).focus({preventScroll:true});
  });
});
$('reset').addEventListener('click',()=>ask('Reset demo data?','All local edits will be replaced by the original sample data.','Reset demo',()=>{
  state=fresh(); resetFilters(); taskScope='open'; companySelection='';
  persist('Demo restored.');
}));
confirm.addEventListener('close',()=>{
  const entry=confirmation; confirmation=null;
  if(confirm.returnValue==='confirm'&&entry&&(!entry.requiresCurrent||readyToWrite())) entry.action();
  if(deferredStorage!==undefined&&!hasModal()) receiveWorkspace(deferredStorage);
});
$('view').addEventListener('click',event=>{
  const button=event.target.closest('[data-edit]');
  if(button) {
    const deal=state.deals.find(d=>d.id===button.dataset.edit);
    if(deal) openEditor(deal);
  } else if(event.target.closest('[data-lane-add]')){
    const lane=event.target.closest('[data-lane-add]').dataset.laneAdd;
    openEditor(undefined,{draft:dealDraft(null,lane)});
  } else if(event.target.closest('[data-company-back]')){
    const chosen=companySelection; companySelection=''; render();
    [...$('view').querySelectorAll('[data-company]')].find(element=>element.dataset.company===chosen)?.focus();
  } else if(event.target.closest('[data-company]')){
    companySelection=event.target.closest('[data-company]').dataset.company; render();
    $('view').querySelector('[data-company-back]')?.focus();
  } else if(event.target.closest('[data-task-scope]')){
    taskScope=event.target.closest('[data-task-scope]').dataset.taskScope; render();
    $('view').querySelector('[aria-pressed="true"]')?.focus();
  } else if(event.target.closest('[data-task]')){
    const task=state.tasks.find(t=>t.id===event.target.closest('[data-task]').dataset.task);
    if(task) openTask(task);
  }
});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>closeWithDraft($(button.dataset.close))));
for(const dialog of allDialogs()) {
  if(dialog===confirm)continue;
  dialog.addEventListener('cancel',event=>{ event.preventDefault(); closeWithDraft(dialog); });
  dialog.addEventListener('close',()=>{
    if(!dialog.open) dialogStart.delete(dialog);
    if(deferredStorage!==undefined&&!hasModal()) receiveWorkspace(deferredStorage);
  });
}
function filtersChanged(){ activeView=''; render(); }
for(const key of ['stage','sort','owner-filter','priority-filter']) $(key).addEventListener('change',filtersChanged);
$('query').addEventListener('input',()=>{
  cancelAnimationFrame(queryFrame);
  queryFrame=requestAnimationFrame(()=>{
    queryFrame=0;
    if(phone.matches&&lastPage==='pipeline'&&layout==='board'&&!$('stage').value&&q().trim()){
      const rows=rowsNow();
      if(rows.length&&!rows.some(d=>d.stage===pickedLane)) pickedLane=rows[0].stage;
    }
    filtersChanged();
  });
});
$('clear-filters').addEventListener('click',()=>{
  for(const id of ['query','stage','owner-filter','priority-filter'])$(id).value='';
  activeView=''; selected.clear(); render(); $('query').focus();
});
$('switcher').addEventListener('click',event=>{
  const button=event.target.closest('[data-layout]');
  if(!button||button.dataset.layout===layout) return;
  layout=button.dataset.layout;
  activeView=''; selected.clear(); keepLayout(); render();
});
$('view').addEventListener('change',event=>{
  const {select,taskCheck}=event.target.dataset;
  if(event.target.id==='select-shown'){
    const check=event.target.checked;
    selected.clear();
    if(check) for(const deal of shownRows) selected.add(deal.id);
    for(const input of $('view').querySelectorAll('[data-select]')) input.checked=check;
    refreshBulk();
  }
  if(select){ if(event.target.checked) selected.add(select); else selected.delete(select); refreshBulk(); }
  if(taskCheck) {
    if(!readyToWrite()){event.target.checked=!event.target.checked;return;}
    const task=state.tasks.find(t=>t.id===taskCheck);
    if(!task) return;
    task.done=event.target.checked;
    log((task.done?'Completed ':'Reopened ')+task.name,'Task status changed','task');
    persist(task.done?'Task completed.':'Task reopened.');
    $('view').querySelector('[aria-pressed="true"]')?.focus();
  }
});
$('bulk-stage').addEventListener('change',refreshBulk);
$('clear-selection').addEventListener('click',()=>{ selected.clear(); render(); $('query').focus(); });
$('bulk-move').addEventListener('click',()=>{
  if(!readyToWrite())return;
  const target=$('bulk-stage').value, ids=new Set(selected);
  const originals=new Map(state.deals.filter(d=>ids.has(d.id)&&d.stage!==target).map(d=>[d.id,d.stage]));
  const {rows,changed}=applyBulkMove(state.deals,ids,target);
  if(!changed){notify('Selected deals are already in that stage.');return;}
  state.deals=rows; selected.clear();
  log('Moved '+changed+' '+(changed===1?'deal':'deals')+' to '+stageLabel(target),'Bulk pipeline update');
  persist('Moved '+changed+' '+(changed===1?'deal':'deals')+'.',{originals,target});
  $('query').focus();
});
$('undo-stage').addEventListener('click',()=>{
  const undo=pendingUndo;
  if(!undo||!readyToWrite())return;
  const {rows,restored}=reverseBulkMove(state.deals,undo.originals,undo.target);
  if(!restored){notify('Nothing to undo; those stages already changed.');return;}
  state.deals=rows;
  log('Undid a bulk stage change',restored+' '+(restored===1?'deal restored':'deals restored'));
  persist('Stage move undone.');
  if(lastPage==='pipeline')$('query').focus({preventScroll:true});
});
function openTask(task){
  if(!state.deals.length){notify('Create a deal before adding a task.');return;}
  if(!task&&state.tasks.length>=limits.tasks){notify('The task limit has been reached.');return;}
  activeTask=task?.id??null;
  const taskForm=$('task-form');
  taskForm.reset();
  $('task-title').textContent=task?'Edit task':'New task';
  $('task-remove').hidden=!task;
  const name=taskForm.elements.namedItem('name');
  name.setCustomValidity('');
  name.value=task?.name??'';
  $('task-deal').innerHTML=state.deals.map(d=>`<option value="${escape(d.id)}">${escape(d.name)} · ${escape(d.company)}</option>`).join('');
  if(task) $('task-deal').value=task.dealId;
  taskForm.elements.namedItem('due').value=task?.due??localDay();
  dismissConcurrent();
  $('task-editor').showModal();
  dialogStart.set($('task-editor'),formState(taskForm));
}
$('task-form').addEventListener('input',event=>event.target.setCustomValidity?.(''));
$('task-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!readyToWrite())return;
  const fields=Object.fromEntries(new FormData(event.target));
  const existing=state.tasks.find(t=>t.id===activeTask);
  const data={id:activeTask??id(),name:fields.name.trim(),dealId:fields.dealId,due:fields.due,done:existing?.done??false};
  if(!validTask(data)||!state.deals.some(d=>d.id===data.dealId)){
    const name=event.target.elements.namedItem('name');
    if(!data.name){name.setCustomValidity('Enter a task name, not spaces.');name.reportValidity();}
    else notify('Check the deal and due date.');
    return;
  }
  if(existing) state.tasks=state.tasks.map(t=>t.id===existing.id?data:t);
  else state.tasks.push(data);
  log((existing?'Updated ':'Added ')+data.name,'Task changed','task');
  taskScope=data.done?'done':'open'; $('task-editor').close();
  persist(existing?'Task updated.':'Task created.');
});
$('task-remove').addEventListener('click',()=>{
  const task=state.tasks.find(t=>t.id===activeTask); if(!task)return;
  ask('Delete this task?',task.name+' will be removed from the demo.','Delete task',()=>{
    state.tasks=state.tasks.filter(t=>t.id!==task.id); $('task-editor').close();
    log('Deleted '+task.name,'Task removed','task'); persist('Task deleted.');
  });
});
$('save-view').addEventListener('click',()=>{
  if(state.views.length>=limits.views){notify('Remove a saved view to create another.');return;}
  $('view-form').reset(); $('view-name').setCustomValidity(''); $('view-editor').showModal();
});
$('view-name').addEventListener('input',event=>event.target.setCustomValidity(''));
$('view-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!readyToWrite())return;
  const input=$('view-name');
  const item={id:id(),name:input.value.trim(),query:q(),stage:$('stage').value,owner:$('owner-filter').value,
    priority:$('priority-filter').value,sort:$('sort').value,layout};
  if(!validView(item)){input.setCustomValidity('Enter a name for this view.');input.reportValidity();return;}
  if(state.views.some(v=>v.name.toLowerCase()===item.name.toLowerCase())){input.setCustomValidity('Use a different name for this view.');input.reportValidity();return;}
  state.views.push(item); activeView=item.id;
  $('view-editor').close(); persist('View saved.');
});
$('saved-views').addEventListener('change',()=>{
  activeView=$('saved-views').value; selected.clear();
  const item=state.views.find(v=>v.id===activeView);
  if(item){
    $('query').value=item.query; $('stage').value=item.stage; $('owner-filter').value=item.owner;
    $('priority-filter').value=item.priority; $('sort').value=item.sort;
    layout=item.layout; keepLayout();
  } else resetFilters();
  render();
});
$('remove-view').addEventListener('click',()=>{
  if(!readyToWrite())return;
  const item=state.views.find(v=>v.id===activeView); if(!item)return;
  state.views=state.views.filter(v=>v.id!==item.id); activeView=''; persist('Saved view removed.'); $('saved-views').focus();
});
$('mobile-filters').addEventListener('click',()=>{
  mobileFilters=!mobileFilters; render();
});
function chooseLane(lane){
  if(!stages.some(s=>s.id===lane))return;
  pickedLane=lane;
  if($('stage').value){ $('stage').value=''; activeView=''; }
  render();
  $('mobile-stages').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
}
$('mobile-stages').addEventListener('click',event=>chooseLane(event.target.closest('[data-lane]')?.dataset.lane));
$('mobile-stages').addEventListener('keydown',event=>{
  const keys=['ArrowLeft','ArrowRight','Home','End'];
  if(!keys.includes(event.key)||!event.target.matches('[data-lane]'))return;
  event.preventDefault();
  const index=stages.findIndex(s=>s.id===pickedLane);
  const next=event.key==='Home'?0:event.key==='End'?stages.length-1:(index+(event.key==='ArrowRight'?1:-1)+stages.length)%stages.length;
  chooseLane(stages[next].id);
});
phone.addEventListener('change',render);
function downloadText(name,contents,mime){
  const url=URL.createObjectURL(new Blob([contents],{type:mime}));
  const a=document.createElement('a'); a.href=url; a.download=name;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('export-csv').addEventListener('click',()=>{
  const rows=rowsNow();
  if(!rows.length)return;
  downloadText('relay-pipeline-'+localDay()+'.csv',pipelineCsv(rows),'text/csv;charset=utf-8');
  notify('Exported '+rows.length+' '+(rows.length===1?'deal':'deals')+'.');
});
const workspaceTools=$('workspace-tools'), workspaceSummary=workspaceTools.querySelector('summary');
const narrowWorkspace=matchMedia('(max-width:610px)');
function placeWorkspaceActions(){
  if(narrowWorkspace.matches){
    $('workspace-backup-slot').append($('data-tools'));
    $('workspace-reset-slot').append($('reset'));
  }else{
    workspaceTools.open=false;
    $('workspace-actions').append($('data-tools'),$('reset'));
  }
}
placeWorkspaceActions();
narrowWorkspace.addEventListener('change',placeWorkspaceActions);
document.addEventListener('click',event=>{
  if(event.isTrusted&&workspaceTools.open&&!workspaceTools.contains(event.target)&&!event.target.closest?.('dialog'))workspaceTools.open=false;
});
workspaceTools.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&workspaceTools.open&&!hasModal()){
    event.preventDefault();workspaceTools.open=false;workspaceSummary.focus();
  }
});
$('data-tools').addEventListener('click',()=>{ $('backup-file').value=''; $('backup-status').textContent=''; $('backup-dialog').showModal(); });
$('export').addEventListener('click',()=>{
  downloadText('relay-crm-'+localDay()+'.json',serializeWorkspace(state),'application/json');
  $('backup-status').textContent='Your download is ready.';
});
$('prepare-import').addEventListener('click',async()=>{
  const file=$('backup-file').files[0];
  if(!file){$('backup-status').textContent='Choose a JSON backup first.';return;}
  if(file.size>limits.bytes){$('backup-status').textContent='Choose a Relay JSON backup smaller than 500 KB.';return;}
  try{
    const candidate=parseWorkspace(await file.text());
    if(!$('backup-dialog').open || $('backup-file').files[0]!==file) return;
    ask('Replace this workspace?',`Restore ${candidate.deals.length} deals, ${candidate.tasks.length} tasks and ${candidate.views.length} saved views. This replaces your current local data.`,'Restore backup',()=>{
      state=candidate; resetFilters(); taskScope='open'; companySelection='';
      $('backup-dialog').close(); persist('Workspace restored.');
    });
  }catch(error){if($('backup-dialog').open&&$('backup-file').files[0]===file) $('backup-status').textContent=error.message;}
});
window.addEventListener('hashchange',()=>{
  cancelAnimationFrame(queryFrame); queryFrame=0; render();
});
window.addEventListener('storage',event=>{
  if(event.key===storageKey) receiveWorkspace(event.newValue);
});
render();
