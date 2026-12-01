// Read-only Premium subscription status with automatic time-bound status refresh.
// Subscription records are written only by trusted server-side systems.
(() => {
  const auth=firebase.auth();
  const db=firebase.firestore();
  const card=document.getElementById("premiumSubscriptionCard");
  const status=document.getElementById("premiumSubscriptionState");
  const plan=document.getElementById("premiumSubscriptionPlan");
  const dates=document.getElementById("premiumSubscriptionDates");
  const note=document.getElementById("premiumSubscriptionNote");
  if(!card||!status||!plan||!dates||!note)return;
  let stop=null;
  let refreshTimer=null;
  const asDate=value=>{
    if(value&&typeof value.toDate==="function")return value.toDate();
    if(typeof value==="string"||typeof value==="number"){
      const parsed=new Date(value);
      return Number.isNaN(parsed.getTime())?null:parsed;
    }
    return null;
  };
  const format=value=>value?value.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Not available";
  function clearRefreshTimer(){
    if(refreshTimer!==null){clearTimeout(refreshTimer);refreshTimer=null;}
  }
  function renderEmpty(message){
    clearRefreshTimer();
    status.textContent=message;
    status.dataset.state="inactive";
    plan.textContent="Plan: None";
    dates.textContent="Start date: — · Expiry date: —";
    note.textContent="No subscription is active. Test checkout records do not activate Premium.";
  }
  function renderSubscriptionData(data){
    clearRefreshTimer();
    const startsAt=asDate(data.startsAt);
    const expiresAt=asDate(data.expiresAt);
    const now=new Date();
    let label="Not active";
    let state="inactive";
    if(data.status==="active"&&startsAt&&expiresAt&&expiresAt>startsAt){
      if(now<startsAt){label="Scheduled";state="scheduled";}
      else if(now<expiresAt){label="Active";state="active";}
      else{label="Expired";state="expired";}
    }else if(data.status==="expired"||(expiresAt&&expiresAt<=now)){
      label="Expired";state="expired";
    }else if(data.status==="pending"){
      label="Pending activation";state="pending";
    }
    status.textContent=label;
    status.dataset.state=state;
    const allowedPlans=["weekly","monthly","yearly"];
    plan.textContent="Plan: "+(allowedPlans.includes(data.plan)?data.plan.charAt(0).toUpperCase()+data.plan.slice(1):"Not available");
    dates.textContent="Start date: "+format(startsAt)+" · Expiry date: "+format(expiresAt);
    note.textContent=state==="active"
      ?"Your subscription is within its recorded validity period. Status will update automatically at the expiry time. Renewal and billing are not enabled yet."
      :state==="expired"
        ?"This subscription has expired. Premium subscription benefits are not active. Manual admin badges are managed separately."
        :"Premium subscription benefits are not active. A test transaction cannot change this status.";
    // Refresh at the next start/expiry boundary even if Firestore sends no new snapshot.
    const boundaries=[startsAt,expiresAt].filter(value=>value&&value.getTime()>now.getTime());
    if(boundaries.length){
      const nextBoundary=Math.min(...boundaries.map(value=>value.getTime()));
      const delay=Math.min(Math.max(1000,nextBoundary-now.getTime()+1000),2147483000);
      refreshTimer=setTimeout(()=>renderSubscriptionData(data),delay);
    }
  }
  function renderSubscription(doc){
    if(!doc.exists){renderEmpty("Not subscribed");return;}
    renderSubscriptionData(doc.data()||{});
  }
  auth.onAuthStateChanged(user=>{
    if(stop){stop();stop=null;}
    clearRefreshTimer();
    if(!user){renderEmpty("Sign in to view your subscription");return;}
    status.textContent="Checking subscription…";
    status.dataset.state="loading";
    stop=db.collection("premiumSubscriptions").doc(user.uid).onSnapshot(
      renderSubscription,
      ()=>renderEmpty("Subscription status is temporarily unavailable")
    );
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"&&auth.currentUser){
      db.collection("premiumSubscriptions").doc(auth.currentUser.uid).get()
        .then(renderSubscription)
        .catch(()=>{});
    }
  });
})();