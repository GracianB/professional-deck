import {createDemoEngine} from './core.mjs';
import {createDemoDefinitions} from './demos.mjs';
const engine=createDemoEngine(createDemoDefinitions());
const defs=engine.list(), sessions=new Map(defs.map(d=>[d.id,engine.create(d.id)]));
const $=id=>document.getElementById(id);
let active=defs[0].id;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const label=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/Pct/g,' %').replace(/^./,c=>c.toUpperCase());
const fmt=n=>n===null?'Not applicable':typeof n==='number'?new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(n):String(n);
const euro=n=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(n);
const monetary=new Set(['monthlyRecurringRevenue','weeklyServiceCost','attributedRevenue','incrementalRevenue','incrementalContribution','cpa','paidChannelCAC']);
const session=()=>sessions.get(active);
const announce=t=>{$('status').textContent=t;};
function safe(fn){try{fn();}catch(e){announce('Action rejected: check the value, available capacity or scenario format.');}}
function apply(action){try{session().dispatch(action);render(false);announce('Decision applied. Metrics recalculated.');}catch{render();announce('Decision rejected. Previous scenario values restored.');}}
function numberField(name,value,min,max,step,onChange){const l=el('label',name,'field'),i=el('input');i.type='number';i.min=min;i.max=max;i.step=step;i.value=value;i.addEventListener('change',()=>{if(!i.value||!i.checkValidity()){announce('Enter a valid number within the displayed bounds.');return;}onChange(i.valueAsNumber);});l.append(i);return l;}
function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
function table(headers,rows){const wrap=el('div',undefined,'scroll'),t=el('table'),h=el('thead'),tr=el('tr');headers.forEach(x=>{const th=el('th',x);th.scope='col';tr.append(th);});h.append(tr);t.append(h);const body=el('tbody');rows.forEach(row=>{const tr=el('tr');row.forEach(x=>tr.append(el('td',String(x))));body.append(tr);});t.append(body);wrap.append(t);return wrap;}
function render(rebuild=true){
 const d=defs.find(x=>x.id===active),{state,metrics,history}=session().snapshot();
 $('demo-title').textContent=d.title.en;$('objective').textContent=d.objective;
 $('assumptions').replaceChildren(...d.assumptions.map(x=>el('li',x)));
 $('metrics').replaceChildren(...Object.entries(metrics).filter(([k,v])=>!Array.isArray(v)&&k!=='prioritySignal'&&k!=='recommendation').map(([k,v])=>{const p=el('div',undefined,'metric');p.append(el('small',label(k)),el('strong',monetary.has(k)&&v!==null?euro(v):fmt(v)));return p;}));
 const detail=$('detail');detail.replaceChildren();
 if(active==='agency'){
  detail.append(el('p','Uncovered service hours = demand − allocated capacity. Priority is a synthetic input.'),table(['Account','Uncovered hours','Risk input','Incident'],metrics.queue.map(a=>[a.name,a.uncovered,a.risk,a.reason])));
 }else if(active==='health'){
  detail.append(el('p',metrics.recommendation),table(['Signal','Weight','Contribution','Gap'],metrics.breakdown.map(x=>[x.signal,x.weight,x.contribution,x.gap])));
  const meter=el('meter');meter.min=0;meter.max=100;meter.value=metrics.score;meter.setAttribute('aria-label','Weighted health score');detail.append(meter);
 }else{
  detail.append(el('p','Contribution = incremental attributed revenue × gross margin − channel spend. This is not a forecast.'),table(['Metric','Formula'],[['ROAS','Attributed revenue / channel spend'],['MER','All revenue / all marketing spend'],['Paid CAC','Channel spend / expected new customers'],['Break-even ROAS','1 / (margin × incrementality)']]));
 }
 $('history').textContent=history.length?history.map((a,i)=>String(i+1)+'. '+JSON.stringify(a)).join('\n'):'No decisions yet.';
 if(!rebuild){if(active==='agency'){for(const a of state.accounts){const i=document.querySelector('[data-allocation="'+a.id+'"]');if(i){i.max=a.hours;i.value=a.allocated;}const b=document.querySelector('[data-resolve="'+a.id+'"]');if(b)b.disabled=!a.open;}}return;}
 const controls=$('controls');controls.replaceChildren();
 if(active==='agency'){
  controls.append(numberField('Weekly capacity (hours)',state.capacity,0,160,1,v=>apply({type:'capacity',value:v})));
  for(const a of state.accounts){const group=el('div',undefined,'row');const f=numberField(a.name+' allocated hours',a.allocated,0,a.hours,1,v=>apply({type:'allocate',id:a.id,hours:v}));f.querySelector('input').dataset.allocation=a.id;const b=button('Resolve incident',()=>apply({type:'resolve',id:a.id}));b.dataset.resolve=a.id;b.disabled=!a.open;group.append(f,b);controls.append(group);}
 }else if(active==='health'){
  for(const [k,v] of Object.entries(state.signals))controls.append(numberField(label(k)+' (0–100)',v,0,100,1,value=>apply({type:'set-signal',signal:k,value})));
  const group=el('fieldset');group.append(el('legend','Weights must total 100'));const inputs={};for(const [k,v] of Object.entries(state.weights)){const f=numberField(label(k)+' weight',v,0,100,1,()=>{});inputs[k]=f.querySelector('input');group.append(f);}group.append(button('Apply weights',()=>{if(Object.values(inputs).some(i=>!i.value||!i.checkValidity())){announce('Invalid weights.');return;}apply({type:'set-weight',weights:Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.valueAsNumber]))});}));controls.append(group);
 }else{
  const bounds={spend:[0,1e7],cpa:[.01,1e5],aov:[0,1e5],marginPct:[0,100],incrementalPct:[0,100],otherRevenue:[0,1e8],otherSpend:[0,1e7],newCustomerPct:[0,100]};
  for(const [k,v] of Object.entries(state))controls.append(numberField(label(k),v,...bounds[k],.01,value=>apply({type:'set-input',field:k,value})));
 }
}
for(const d of defs){const b=button(d.title.en,()=>{active=d.id;for(const x of $('navigation').children)x.setAttribute('aria-pressed',String(x===b));$('transfer').value='';announce('Scenario selected.');render();});b.setAttribute('aria-pressed',String(d.id===active));$('navigation').append(b);}
$('theme').addEventListener('click',()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='light'?'dark':'light';});
$('reset').addEventListener('click',()=>{session().reset();$('transfer').value='';render();announce('Scenario reset.');});
$('export').addEventListener('click',()=>{$('transfer').value=session().exportState();announce('Scenario JSON ready to copy.');});
$('import').addEventListener('click',()=>safe(()=>{session().importState($('transfer').value);render();announce('Scenario imported and replayed.');}));
$('save').addEventListener('click',()=>safe(()=>{localStorage.setItem('mewtwo-demo-v1:'+active,session().exportState());announce('Saved on this browser only.');}));
$('load').addEventListener('click',()=>safe(()=>{const v=localStorage.getItem('mewtwo-demo-v1:'+active);if(v===null){announce('No local save for this scenario.');return;}session().importState(v);render();announce('Local scenario loaded.');}));
render();
