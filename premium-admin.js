// Administrator-only Premium verification review panel.
(() => {
  const ADMIN_UID="8Ec4cV787gMZLjlJTCL4CUXh9J03";
  const auth=firebase.auth(),db=firebase.firestore();
  const TEST_API="https://connect-social-payments-test.williamsjenifermary.workers.dev";
  const panel=document.getElementById("adminVerificationRequests");
  const adminNav=document.getElementById("adminNav");
  const refreshButton=document.getElementById("adminRefresh");
  const paymentsPanel=document.getElementById("adminPayments");
  const testTransactionsPanel=document.getElementById("adminTestTransactions");
  const testTransactionsRefresh=document.getElementById("adminTestTransactionsRefresh");
  const testTransactionsSearch=document.getElementById("adminTestTransactionsSearch");
  const testTransactionCount=document.getElementById("testTransactionCount");
  let testTransactionRows=[];
  const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const when=v=>v&&v.toDate?v.toDate().toLocaleString():v?new Date(v).toLocaleString():"Date unavailable";
  let allowed=false;
  async function load(){
    if(!allowed||!panel)return;
    panel.innerHTML='<p class="muted">Loading verification requests…</p>';
    try{
      const snap=await db.collection("verificationRequests").orderBy("createdAt","desc").limit(100).get();
      panel.innerHTML=snap.docs.map(doc=>{
        const r=doc.data(),paid=r.paymentStatus==="paid",approved=r.status==="approved";
        const paymentLabel=paid?"Payment confirmed":"Payment not connected / not confirmed";
        const link=r.publicLink?'<p><a href="'+safe(r.publicLink)+'" target="_blank" rel="noopener noreferrer">Open public reference</a></p>':"";
        const actions=approved
          ?'<button type="button" class="secondary" data-premium-revoke="'+safe(r.uid)+'" data-request="'+safe(doc.id)+'">Revoke badge</button>'
          :r.status==="rejected"
            ?'<small>Application rejected</small>'
            :'<button type="button" class="primary" data-premium-approve="'+safe(r.uid)+'" data-request="'+safe(doc.id)+'" '+(!paid?'disabled title="Payment must be confirmed first"':'')+'>'+(!paid?'Approve (payment required)':'Approve & verify')+'</button> <button type="button" class="secondary" data-premium-reject="'+safe(doc.id)+'">Reject</button>';
        return '<div class="admin-entry"><b>'+safe(r.displayName||r.username||"Member")+'</b><small>@'+safe(r.username||"unknown")+' · '+safe(r.plan||"")+" · "+safe(r.currency||"")+" "+safe(r.price||"")+'</small><small>Submitted: '+safe(when(r.createdAt))+'</small><small>Status: '+safe(r.status||"pending")+' · '+paymentLabel+'</small><p>'+safe(r.applicationType||"")+'</p><p>'+safe(r.reason||"")+'</p>'+link+actions+'</div>';
      }).join("")||'<p class="muted">No verification applications yet.</p>';
    }catch(err){panel.innerHTML='<p class="muted">Could not load requests: '+safe(err.message)+'</p>';}
  }
  async function loadPayments(){
    if(!allowed||!paymentsPanel)return;
    paymentsPanel.innerHTML='<p class="muted">Loading payment records…</p>';
    try{
      const snap=await db.collection("payments").orderBy("createdAt","desc").limit(100).get();
      if(snap.empty){
        paymentsPanel.innerHTML='<p class="muted">No confirmed payment records yet. This section will populate only after secure checkout and server-side payment verification are connected.</p>';
        return;
      }
      paymentsPanel.innerHTML=snap.docs.map(doc=>{
        const p=doc.data();
        const amount=String(p.currency||"")+" "+String(p.amount??"");
        const date=p.createdAt&&p.createdAt.toDate?p.createdAt.toDate().toLocaleString():"Date unavailable";
        return '<div class="admin-entry"><b>'+safe(p.username||p.customerName||"Connect Social member")+'</b><small>Plan: '+safe(p.plan||"Not specified")+' · '+safe(amount)+'</small><small>Status: '+safe(p.status||"unavailable")+'</small><small>Reference: '+safe(p.reference||"Not available")+'</small><small>Date: '+safe(date)+'</small></div>';
      }).join("");
    }catch(err){
      paymentsPanel.innerHTML='<p class="muted">Payment records are not available yet. '+safe(err.message)+'</p>';
    }
  }

  function renderTestTransactions(){
    if(!testTransactionsPanel)return;
    const term=(testTransactionsSearch?.value||"").trim().toLowerCase();
    const rows=testTransactionRows.filter(row=>[row.username,row.displayName,row.email,row.plan,row.reference,row.country,row.currency,row.status].join(" ").toLowerCase().includes(term));
    if(testTransactionCount)testTransactionCount.textContent=String(testTransactionRows.length);
    if(!rows.length){
      testTransactionsPanel.innerHTML='<div class="test-transactions-empty"><strong>'+(term?'No matching test transactions':'No test transactions recorded yet')+'</strong><span class="muted">'+(term?'Try another search term.':'The secure test-event recorder has not been connected yet. Once configured, simulated checkout events will appear here. No real payment has been made.')+'</span></div>';
      return;
    }
    testTransactionsPanel.innerHTML='<table class="test-transactions-table"><thead><tr><th>Member</th><th>Plan</th><th>Country</th><th>Amount shown</th><th>Reference</th><th>Status</th><th>Date</th></tr></thead><tbody>'+rows.map(row=>{const member=String(row.displayName||row.username||"Connect Social member"),email=String(row.email||"");const emailLine=email&&email.toLowerCase()!==member.toLowerCase()?'<span class="test-transaction-sub">'+safe(email)+'</span>':"";return '<tr><td><span class="test-transaction-member">'+safe(member)+'</span>'+emailLine+'</td><td>'+safe(row.plan||"—")+'</td><td>'+safe(row.country||"—")+'</td><td>'+safe((row.currency||"")+" "+(row.displayedPrice||row.amount||"—"))+'</td><td>'+safe(row.reference||"—")+'</td><td><span class="test-transaction-status">TEST ONLY · NOT PAID</span></td><td>'+safe(when(row.createdAt))+'</td></tr>';}).join("")+'</tbody></table>';
  }
  async function loadTestTransactions(){
    if(!allowed||!testTransactionsPanel)return;
    testTransactionsPanel.innerHTML='<div class="test-transactions-empty"><strong>Loading test transaction history…</strong></div>';
    try{
      const user=auth.currentUser;
      if(!user)throw new Error("Administrator sign-in required.");
      const token=await user.getIdToken(true);
      const response=await fetch(TEST_API+"/test-events",{method:"GET",headers:{"Authorization":"Bearer "+token}});
      const result=await response.json();
      if(!response.ok||result.success!==true)throw new Error(result.message||"Could not load test history.");
      testTransactionRows=Array.isArray(result.events)?result.events:[];
      renderTestTransactions();
    }catch(err){
      testTransactionsPanel.innerHTML='<div class="test-transactions-empty"><strong>Test history is not connected yet</strong><span class="muted">The private test-event collection is prepared, but trusted server-side recording still needs to be configured. '+safe(err.message)+'</span></div>';
      if(testTransactionCount)testTransactionCount.textContent="—";
    }
  }
  auth.onAuthStateChanged(user=>{
    allowed=!!user&&user.uid===ADMIN_UID;
    if(allowed){load();loadPayments();loadTestTransactions();}
    else{
      if(panel)panel.innerHTML='<p class="muted">Administrator access required.</p>';
      if(testTransactionsPanel)testTransactionsPanel.innerHTML='<p class="muted">Administrator access required.</p>';
      if(paymentsPanel)paymentsPanel.innerHTML='<p class="muted">Administrator access required.</p>';
    }
  });
  adminNav?.addEventListener("click",()=>{load();loadPayments();loadTestTransactions();});
  refreshButton?.addEventListener("click",()=>{load();loadPayments();loadTestTransactions();});
  testTransactionsRefresh?.addEventListener("click",loadTestTransactions);
  testTransactionsSearch?.addEventListener("input",renderTestTransactions);
  document.addEventListener("click",async e=>{
    if(!allowed||!panel||!panel.contains(e.target))return;
    if(!(e.target instanceof Element))return;
    const approve=e.target.closest("[data-premium-approve]");
    const reject=e.target.closest("[data-premium-reject]");
    const revoke=e.target.closest("[data-premium-revoke]");
    try{
      if(approve){
        const requestRef=db.collection("verificationRequests").doc(approve.dataset.request);
        const requestSnap=await requestRef.get();
        if(!requestSnap.exists||requestSnap.data().paymentStatus!=="paid"){
          window.connectToast("Approval is locked until secure payment confirmation is received.");
          return;
        }
        if(!confirm("Approve this application and add the blue badge?"))return;
        approve.disabled=true;
        const batch=db.batch();
        batch.update(db.collection("users").doc(approve.dataset.premiumApprove),{verified:true,verifiedAt:firebase.firestore.FieldValue.serverTimestamp(),verifiedBy:auth.currentUser.uid});
        batch.update(requestRef,{status:"approved",reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:auth.currentUser.uid});
        await batch.commit();
        await load();
        window.connectToast("Verification approved.");
        return;
      }
      if(reject){
        if(!confirm("Reject this verification application?"))return;
        reject.disabled=true;
        await db.collection("verificationRequests").doc(reject.dataset.premiumReject).update({status:"rejected",reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:auth.currentUser.uid});
        const entry=reject.closest(".admin-entry");
        if(entry)entry.innerHTML='<p class="muted">Application rejected successfully.</p>';
        load();
        return;
      }
      if(revoke){
        if(!confirm("Remove this member's verification badge?"))return;
        revoke.disabled=true;
        const batch=db.batch();
        batch.update(db.collection("users").doc(revoke.dataset.premiumRevoke),{verified:false,verifiedAt:null,verifiedBy:null});
        batch.update(db.collection("verificationRequests").doc(revoke.dataset.request),{status:"revoked",reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:auth.currentUser.uid});
        await batch.commit();
        await load();
        window.connectToast("Verification badge revoked.");
      }
    }catch(err){
      const notice=document.createElement("p");notice.className="muted";notice.textContent="Action failed: "+(err.message||"Unknown error")+". Check administrator access and Firestore rules.";
      panel.prepend(notice);
    }
  });
})();
