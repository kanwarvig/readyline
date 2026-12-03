import { initialState, reduce, assessment } from './engine.mjs';
import { parseUpdate } from './agent-client.mjs';

const $ = selector => document.querySelector(selector);
const storageKey = 'readyline-workspace-v1';
const dayNames = ['Thursday','Friday','Saturday','Sunday','Monday','Tuesday','Wednesday'];
const dayLabel = day => dayNames[day % 7] + (day >= 7 ? ' · Week ' + (Math.floor(day / 7) + 1) : '');
const labels = {blocked:'Blocked',review:'Needs review',ready:'Ready for QC',approved:'Approved'};
const titles = {completion:'Vendor completion report',photo:'Evidence received','kitchen-photo':'Evidence received','hallway-photo':'Evidence received',delay:'Material delay',resolved:'Delay resolved','wrong-property':'Property correction','next-day':'Simulation clock advanced',approve:'Human approval',unclear:'Clarification needed',clarified:'Operator clarification'};
const escape = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const activeHome = () => state.homes.find(h => h.id === selected);
let state = readState(), selected = state.homes[0].id, view = 'order', noticeTimer, dialogHome;

function readState() {
  const base = initialState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.version === base.version && Array.isArray(saved.events) && Number.isInteger(saved.day) && saved.day >= 0) {
      const restored = {...base, day:saved.day, events:saved.events};
      for (const home of restored.homes) assessment(restored,home.id);
      return restored;
    }
  } catch { /* An incompatible save or unavailable storage starts a fresh session. */ }
  return base;
}
function notify(text) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = text;
  noticeTimer = setTimeout(() => { $('#notice').textContent = ''; },4800);
}
function persist() {
  try { localStorage.setItem(storageKey,JSON.stringify(state)); return true; }
  catch { return false; }
}
function record(event) {
  const updated = reduce(state,event);
  if (updated === state) {
    notify(state.events.some(e=>e.id === event.id) ? 'Duplicate received. The original decision is still on record.' : 'This update does not apply to the current work order.');
    return;
  }
  state = updated;
  const saved = persist();
  render();
  notify(saved ? 'Recorded · ' + (titles[event.type] || 'Work order updated') : 'Updated for this session. Browser storage is unavailable.');
}
function badge(status) {
  return '<span class="status '+status+'">'+labels[status]+'</span>';
}
function lane(title,items,style) {
  return '<section class="lane '+style+'"><h4>'+title+'</h4>'+(items.length ? '<ul>'+items.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul>' : '<p>Nothing on hold</p>')+'</section>';
}
function fixture(scopeId) {
  const caption=scopeId==='kitchen'?'Kitchen flooring':'Hallway transition';
  return '<details class="fixture"><summary>Inspect simulated photo</summary><figure><img src="./'+scopeId+'.jpg" alt="Synthetic example of '+caption.toLowerCase()+'" loading="lazy"><figcaption>'+caption+' · Synthetic photo for this simulation.</figcaption></figure></details>';
}
function workOrder(home,a) {
  const evidence = a.evidence.map(item=>{
    const source = a.trace.find(event=>event.id===item.sourceId);
    const isFixture = item.verified && home.id==='maple' && ['kitchen','hallway'].includes(item.id);
    return '<div class="evidence-item"><span aria-hidden="true" class="ev-icon '+(item.verified?'':'missing')+'">'+(item.verified?'✓':'?')+'</span><div><span class="evidence-label">'+escape(item.label)+'</span><p class="evidence-detail">'+escape(source?.text || 'No completion evidence recorded.')+'</p>'+(isFixture?fixture(item.id):'')+'</div><span class="evidence-flag '+(item.verified?'':'missing')+'">'+(item.verified?'Received':'Missing')+'</span></div>';
  }).join('');
  return '<div class="case-body"><section class="decision">'+badge(a.status)+'<h3>'+escape(a.title)+'</h3><p>'+escape(a.summary)+'</p><div class="next-action"><b>Next action</b>'+escape(a.nextAction)+'</div><div class="owner-line">Owner · '+escape(a.owner)+'</div></section><div class="work-lanes">'+lane('Can continue',a.continues,'')+lane('On hold',a.pauses,'pause')+'</div><div class="section-head"><h3>Scope &amp; evidence</h3><small>'+a.evidence.filter(e=>e.verified).length+'/'+a.evidence.length+' received</small></div><div class="evidence">'+evidence+'</div>'+(a.canApprove?'<button class="btn btn-primary approval" id="approve">Approve work order</button>':'')+'</div>';
}
function timeline(a) {
  const rows = [...a.trace].reverse().map(e=>'<li><span class="event-title">'+escape(titles[e.type] || 'Work-order update')+'</span><span class="event-day">'+dayLabel(e.day)+'</span><p class="event-text">'+escape(e.text)+'</p>'+(e.retracted?'<p class="evidence-detail">Retracted by a property correction.</p>':'')+(e.modelReview?'<details class="fixture"><summary>Inspect model review</summary><p>'+escape(typeof e.modelReview==='string'?e.modelReview:JSON.stringify(e.modelReview))+'</p></details>':'')+(e.homeId?'<button class="text-btn event-replay" data-replay="'+escape(e.id)+'">Replay same event</button>':'')+'</li>').join('');
  return '<div class="case-body"><ol class="timeline">'+rows+'</ol></div>';
}
function render() {
  const assessed = state.homes.map(home=>({home,a:assessment(state,home.id)}));
  const attention = assessed.filter(x=>['review','blocked'].includes(x.a.status)).length;
  const qc = assessed.filter(x=>x.a.status==='ready').length;
  $('#clock-day').textContent = dayLabel(state.day);
  $('#stats').innerHTML = [[state.homes.length,'Portfolio homes','Active in this simulation'],[attention,'Need attention','Blocked or missing information'],[qc,'Awaiting sign-off','Evidence ready for review']].map(([n,label,note])=>'<div class="stat"><span class="stat-num">'+n+'</span><span class="stat-name">'+label+'<span class="stat-note">'+note+'</span></span></div>').join('');
  $('#home-count').textContent=state.homes.length;
  $('#homes').innerHTML=assessed.map(({home,a})=>'<button class="home '+(home.id===selected?'active':'')+'" data-home="'+home.id+'" aria-pressed="'+(home.id===selected)+'"><span class="home-title">'+escape(home.address)+(home.id===selected?'<span aria-hidden="true" class="home-arrow">↗</span>':'')+'</span><span class="home-city">'+escape(home.city)+'</span>'+badge(a.status)+'</button>').join('');
  const home = activeHome(), a = assessment(state,selected);
  $('#case').innerHTML='<header class="case-header"><div><p class="eyebrow">Work order</p><h2 class="case-title">'+escape(home.address)+'</h2><p class="case-meta">'+escape(home.city)+'<span class="sep">/</span>Target · '+escape(home.target)+'</p></div><button class="btn btn-primary" id="add-update"><span aria-hidden="true">＋</span> Add update</button></header><nav class="tabs" aria-label="Case view">'+[['order','Work order'],['history','Event history']].map(([id,name])=>'<button type="button" data-view="'+id+'" class="tab '+(view===id?'active':'')+'" aria-pressed="'+(view===id)+'">'+name+'</button>').join('')+'</nav>'+(view==='order'?workOrder(home,a):timeline(a));
}
function openUpdate() {
  dialogHome=selected;
  const home=activeHome(), a=assessment(state,selected);
  $('#update-address').textContent=home.address+' · '+home.city;
  $('#parse-error').textContent='';
  $('#update-text').value='';
  const choices = [
    ...home.scope.map(s=>({type:'photo',scopeId:s.id,label:'Supply '+s.label.toLowerCase()+' evidence'})),
    {type:'delay',label:'Report a backorder'},{type:'resolved',label:'Materials arrived'},
    {type:'completion',label:'Report completion'},{type:'wrong-property',label:'Retract latest vendor update'},
  ];
  if (a.title==='Clarify update') choices.push({type:'clarified',label:'Mark clarification resolved'});
  $('#presets').innerHTML=choices.map(c=>'<button type="button" class="preset" data-event="'+c.type+'" data-scope="'+escape(c.scopeId||'')+'">'+escape(c.label)+'</button>').join('');
  $('#update-dialog').showModal();
}
$('#homes').addEventListener('click',e=>{
  const button=e.target.closest('[data-home]'); if (!button) return;
  selected=button.dataset.home;view='order';render();
  $('#homes').querySelector('[data-home="'+selected+'"]').focus({preventScroll:true});
});
$('#case').addEventListener('click',e=>{
  const button=e.target.closest('button'); if (!button) return;
  if (button.dataset.view) { view=button.dataset.view;render();$('#case').querySelector('[data-view="'+view+'"]').focus({preventScroll:true}); }
  else if (button.id==='add-update') openUpdate();
  else if (button.id==='approve') record({type:'approve',homeId:selected});
  else if (button.dataset.replay) { const original=state.events.find(x=>x.id===button.dataset.replay);if(original)record(original); }
});
$('#advance').addEventListener('click',()=>record({type:'next-day'}));
$('#presets').addEventListener('click',e=>{
  const button=e.target.closest('[data-event]');if(!button)return;
  const home=state.homes.find(h=>h.id===dialogHome);
  const update={homeId:home.id,type:button.dataset.event};
  if(button.dataset.scope) {
    update.scopeId=button.dataset.scope;
    update.text='Simulated completion evidence received for '+home.scope.find(s=>s.id===update.scopeId).label.toLowerCase()+'.';
  }
  $('#update-dialog').close();
  record(update);
});
let requestToken=0;
$('#update-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const note=$('#update-text').value.trim(), homeId=dialogHome, token=++requestToken;
  if(!note) {$('#parse-error').textContent='Enter a vendor update.';return;}
  $('#send-update').disabled=true;
  $('#parse-error').textContent='';
  try{
    const update=await parseUpdate(note,homeId);
    if(token!==requestToken || !$('#update-dialog').open) return;
    $('#update-dialog').close();record(update);
  }catch(error){if(token===requestToken)$('#parse-error').textContent=error.message || 'Could not process this update.';}
  finally{if(token===requestToken)$('#send-update').disabled=false;}
});
$('#update-dialog').addEventListener('close',()=>{requestToken++;$('#send-update').disabled=false;});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>document.getElementById(button.dataset.close).close()));
$('#reset').addEventListener('click',()=>$('#reset-dialog').showModal());
$('#confirm-reset').addEventListener('click',()=>{state=initialState();selected=state.homes[0].id;view='order';const saved=persist();$('#reset-dialog').close();render();notify(saved?'Starting cases restored.':'Starting cases restored for this session.');});
window.addEventListener('storage',e=>{if(e.key===storageKey){state=readState();render();}});
document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement && e.target.closest('.fixture')){
    e.target.hidden=true;
    e.target.closest('figure').querySelector('figcaption').textContent='Image unavailable. The simulated evidence record is shown above.';
  }
},true);
render();
