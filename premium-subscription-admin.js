// Read-only administrator view of Premium subscription records.
(() => {
  const ADMIN_UID="8Ec4cV787gMZLjlJTCL4CUXh9J03";
  const auth=firebase.auth(), db=firebase.firestore();
  const panel=document.getElementById("adminPremiumSubscriptions");
  const refresh=document.getElementById("adminPremiumSubscriptionsRefresh");
  const search=document.getElementById("adminPremiumSubscriptionsSearch");
  const filter=document.getElementById("adminPremiumSubscriptionsFilter");
  const countTotal=document.getElementById("adminPremiumTotal");
  const countActive=document.getElementById("adminPremiumActive");
  const countScheduled=document.getElementById("adminPremiumScheduled");
  const countExpired=document.getElementById("adminPremiumExpired");
  let allowed=false, records=[];
  const safe=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  function asDate(value){
    if(value&&typeof value.toDate==="function")return value.toDate();
    if(typeof value==="string"||typeof value==="number"){const d=new Date(value);return Number.isNaN(d.getTime())?null:d;}
    return null;
  }
  function dateLabel(value){const d=asDate(value);return d?d.toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"}):"—";}
  function stateOf(data){
    const now=new Date(), start=asDate(data.startsAt), end=asDate(data.expiresAt);
    if(data.status==="expired"||(end&&end<=now))return "expired";
    if(start&&start>now)return "scheduled";
    if(data.status==="active"&&start&&end&&end>start&&start<=now&&now<end)return "active";
    if(data.status==="pending")return "pending";
    return "inactive";
  }
  function updateStats(){
    if(countTotal)countTotal.textContent=String(records.length);
    if(countActive)countActive.textContent=String(records.filter(r=>r.state==="active").length);
    if(countScheduled)countScheduled.textContent=String(records.filter(r=>r.state==="scheduled").length);
    if(countExpired)countExpired.textContent=String(records.filter(r=>r.state==="expired").length);
  }
  function render(){
    if(!panel)return;
    const term=(search?.value||"").trim().toLowerCase();
    const selected=filter?.value||"all";
    const visible=records.filter(r=>(selected==="all"||r.state===selected)&&[r.name,r.username,r.uid,r.plan,r.state].join(" ").toLowerCase().includes(term));
    if(!visible.length){
      panel.innerHTML='<div class="admin-premium-empty"><strong>'+(records.length?(term||selected!=="all"?"No matching subscriptions":"No subscription records"):"No subscription records yet")+'</strong><span>'+(records.length?"Try another search or status filter.":"Subscription records will appear here when created by a trusted backend. Test checkout does not create or activate subscriptions.")+'</span></div>';
      return;
    }
    panel.innerHTML=visible.map(r=>{
      const label={active:"Active",scheduled:"Scheduled",expired:"Expired",pending:"Pending",inactive:"Not active"}[r.state]||"Not active";
      return '<article class="admin-premium-row"><div class="admin-premium-member"><strong>'+safe(r.name)+'</strong><span>@'+safe(r.username||"member")+' · '+safe(r.plan||"Plan unavailable")+'</span></div><span class="admin-premium-status" data-state="'+safe(r.state)+'">'+label+'</span><div class="admin-premium-dates"><span>Start <b>'+safe(dateLabel(r.startsAt))+'</b></span><span>Expiry <b>'+safe(dateLabel(r.expiresAt))+'</b></span></div></article>';
    }).join("");
  }
  async function load(){
    if(!allowed||!panel)return;
    panel.innerHTML='<p class="muted">Loading subscription records…</p>';
    if(refresh)refresh.disabled=true;
    try{
      const snap=await db.collection("premiumSubscriptions").limit(100).get();
      records=await Promise.all(snap.docs.map(async doc=>{
        const data=doc.data()||{}, uid=doc.id;
        let member={};
        try{const userSnap=await db.collection("users").doc(uid).get();if(userSnap.exists)member=userSnap.data()||{};}catch(_){}
        const username=member.username||data.username||"";
        return {uid,username,name:member.displayName||member.name||username||("Member "+uid.slice(0,7)),plan:data.plan||"",startsAt:data.startsAt,expiresAt:data.expiresAt,state:stateOf(data)};
      }));
      updateStats();render();
    }catch(err){
      records=[];updateStats();
      panel.innerHTML='<div class="admin-premium-empty"><strong>Could not load subscriptions</strong><span>'+safe(err.message||"Check administrator access and Firestore rules.")+'</span></div>';
    }finally{if(refresh)refresh.disabled=false;}
  }
  auth.onAuthStateChanged(user=>{
    allowed=!!user&&user.uid===ADMIN_UID;
    if(allowed)load();
    else{
      records=[];updateStats();
      if(panel)panel.innerHTML='<p class="muted">Administrator access required.</p>';
    }
  });
  refresh?.addEventListener("click",load);
  search?.addEventListener("input",render);
  filter?.addEventListener("change",render);
  document.getElementById("adminNav")?.addEventListener("click",load);
  document.getElementById("adminRefresh")?.addEventListener("click",load);
})();
