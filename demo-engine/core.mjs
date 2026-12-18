function createDemoEngine(definitions) {
  const clone = x => JSON.parse(JSON.stringify(x));
  const assert = (ok, code) => {if(!ok) throw new Error(code);};
  const registry = new Map();
  for(const d of definitions){
    assert(d && /^[a-z][a-z0-9-]+$/.test(d.id) && !registry.has(d.id),"INVALID_DEFINITION");
    assert(typeof d.initial==="function"&&typeof d.validate==="function"&&typeof d.reduce==="function"&&typeof d.metrics==="function","INVALID_CONTRACT");
    registry.set(d.id,d);
  }
  function create(id){
    const d=registry.get(id); assert(d,"UNKNOWN_DEMO");
    let state=clone(d.initial()), history=[], listeners=new Set();
    assert(d.validate(state),"INVALID_INITIAL_STATE");
    const snapshot=()=>clone({id,version:d.version,state,metrics:d.metrics(state),history});
    const notify=()=>{for(const fn of listeners){try{fn(snapshot());}catch{/* observers cannot break transaction */}}};
    function dispatch(action){
      assert(action&&typeof action.type==="string"&&history.length<1000,"INVALID_ACTION_OR_HISTORY_LIMIT");
      const safe=clone(action), next=d.reduce(clone(state),safe);
      assert(d.validate(next),"INVALID_TRANSITION");
      d.metrics(next); // verify computation before commit
      state=clone(next); history.push(safe); notify();return snapshot();
    }
    function reset(){state=clone(d.initial());history=[];notify();return snapshot();}
    function exportState(){return JSON.stringify({schema:1,id,version:d.version,actions:history});}
    function importState(raw){
      assert(typeof raw==="string"&&raw.length<=250000,"INVALID_IMPORT_SIZE");
      const p=JSON.parse(raw);
      assert(p&&p.schema===1&&p.id===id&&p.version===d.version&&Array.isArray(p.actions)&&p.actions.length<=1000,"INCOMPATIBLE_IMPORT");
      let candidate=clone(d.initial());const newHistory=[];
      for(const a of p.actions){assert(a&&typeof a.type==="string","INVALID_ACTION");candidate=d.reduce(candidate,clone(a));assert(d.validate(candidate),"INVALID_TRANSITION");d.metrics(candidate);newHistory.push(clone(a));}
      state=clone(candidate);history=newHistory;notify();return snapshot();
    }
    function subscribe(fn){assert(typeof fn==="function","INVALID_LISTENER");listeners.add(fn);return()=>listeners.delete(fn);}
    return Object.freeze({snapshot,dispatch,reset,exportState,importState,subscribe});
  }
  return Object.freeze({list:()=>[...registry.values()].map(({id,version,title,objective,assumptions,actions})=>clone({id,version,title,objective,assumptions,actions})),create});
}
export {createDemoEngine};
