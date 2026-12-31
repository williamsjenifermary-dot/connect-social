// Admin dashboard — access is restricted by the signed-in Firebase UID and Firestore rules.
(function(){
  const ADMIN_UID="8Ec4cV787gMZLjlJTCL4CUXh9J03";
  const adminNav=document.getElementById("adminNav");
  const mobileAdminNav=document.getElementById("mobileAdminNav");
  const adminPage=document.getElementById("adminPage");
  const status=document.getElementById("adminCheckStatus");
  if(!adminNav||!adminPage){if(status)status.textContent="Admin check failed: dashboard elements are missing.";return;}
  if(status)status.textContent="Admin script loaded; checking signed-in account…";
  let isAdmin=false;
  const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const when=v=>v&&v.toDate?v.toDate().toLocaleString():"Date unavailable";
  function showAdmin(on){adminNav.classList.toggle("hidden",!on);if(mobileAdminNav)mobileAdminNav.classList.toggle("hidden",!on);if(!on&&adminPage&&!adminPage.classList.contains("hidden")){adminPage.classList.add("hidden");document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));const feed=document.getElementById("feedPage");if(feed)feed.classList.remove("hidden");}}
  auth.onAuthStateChanged(user=>{
    isAdmin=!!user&&user.uid===ADMIN_UID;
    showAdmin(isAdmin);
    if(status)status.textContent=!user?"Admin check: no signed-in account detected.":(isAdmin?"Admin check: account matched.":"Admin check: signed-in account does not match the configured Admin UID.");
  });
  adminNav.addEventListener("click",async()=>{
    if(!isAdmin)return;
    document.querySelectorAll(".nav[data-page]").forEach(b=>b.classList.toggle("active",b===adminNav));
    document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
    adminPage.classList.remove("hidden");
    await refresh();
  });
  document.getElementById("adminRefresh").addEventListener("click",refresh);
  const manualAuditRefresh=document.getElementById("adminManualVerificationAuditRefresh");
  if(manualAuditRefresh)manualAuditRefresh.addEventListener("click",()=>refresh());
  async function refresh(){
    if(!isAdmin)return;
    if(typeof window.connectLoadAdminPanels==="function")window.connectLoadAdminPanels(true);
    ["adminMembers","adminPosts","adminStories"].forEach(id=>document.getElementById(id).innerHTML='<p class="muted">Loading…</p>');
    try{
      const [users,posts,stories]=await Promise.all([
        db.collection("users").limit(100).get(),
        db.collection("posts").orderBy("createdAt","desc").limit(100).get(),
        db.collection("stories").orderBy("createdAt","desc").limit(100).get()
      ]);
      document.getElementById("adminMemberCount").textContent=users.size;
      await refreshManualVerificationAudit(users.docs);
      document.getElementById("adminPostCount").textContent=posts.size;
      document.getElementById("adminStoryCount").textContent=stories.size;
      document.getElementById("adminMembers").innerHTML=users.docs.map(d=>{
        const u=d.data(),suspended=u.suspended===true,verified=u.verified===true,manual=u.verifiedSource==="manual";
        const badgeLabel=verified?(manual?"Verified · Manual":"Verified"):"Not verified";
        const badgeAction=manual
          ?'<button type="button" class="secondary" data-admin-manual-revoke="'+safe(d.id)+'">Revoke manual badge</button>'
          :(!verified?'<button type="button" class="secondary" data-admin-manual-verify="'+safe(d.id)+'">Grant verification badge</button>':'<small>Badge managed separately</small>');
        return '<div class="admin-entry"><b>'+safe(u.displayName||u.username||"Member")+'</b><small>@'+safe(u.username||"unknown")+' · '+(u.online?"Online":"Offline")+'</small><small>Verification: '+badgeLabel+'</small><small>Account: '+(suspended?'SUSPENDED':'Active')+'</small>'+(suspended&&u.suspensionReason?'<small>Reason: '+safe(u.suspensionReason)+'</small>':'')+'<small>UID: '+safe(d.id)+'</small><button type="button" class="secondary" data-admin-view-profile="'+safe(d.id)+'">View profile</button>'+badgeAction+'<button type="button" class="secondary" data-admin-account-action="'+(suspended?'restore':'suspend')+'" data-id="'+safe(d.id)+'" '+(d.id===auth.currentUser.uid?'disabled':'')+'>'+(suspended?'Restore account':'Suspend account')+'</button></div>';
      }).join("")||'<p class="muted">No members found.</p>';
      document.getElementById("adminPosts").innerHTML=posts.docs.map(d=>{
        const p=d.data();return '<div class="admin-entry"><b>'+safe(p.displayName||p.username||"Member")+'</b><small>'+safe(when(p.createdAt))+'</small><p>'+safe(p.text||"(Photo post)")+'</p>'+(p.imageData?'<small>Includes a photo</small>':'')+'<button class="secondary" data-admin-delete="post" data-id="'+safe(d.id)+'">Remove post</button></div>';
      }).join("")||'<p class="muted">No posts found.</p>';
      document.getElementById("adminStories").innerHTML=stories.docs.map(d=>{
        const s=d.data();return '<div class="admin-entry"><b>'+safe(s.username||s.displayName||"Member")+'</b><small>'+safe(when(s.createdAt))+'</small>'+(s.imageData?'<small>Story contains a photo</small>':'')+'<button class="secondary" data-admin-delete="story" data-id="'+safe(d.id)+'">Remove story</button></div>';
      }).join("")||'<p class="muted">No stories found.</p>';
    }catch(err){
      ["adminMembers","adminPosts","adminStories"].forEach(id=>document.getElementById(id).innerHTML='<p class="muted">Could not load: '+safe(err.message)+'</p>');
    }
  }

  async function refreshManualVerificationAudit(userDocs){
    const host=document.getElementById("adminManualVerificationAudit");
    const count=document.getElementById("adminManualVerificationAuditCount");
    if(!host)return;
    host.innerHTML='<p class="muted">Loading audit history…</p>';
    try{
      const snapshot=await db.collection("manualVerificationAudit").orderBy("createdAt","desc").limit(100).get();
      if(count)count.textContent=snapshot.size;
      const members=new Map(userDocs.map(d=>[d.id,d.data()]));
      host.innerHTML=snapshot.docs.map(d=>{
        const entry=d.data(),member=members.get(entry.targetUid)||{};
        const memberName=member.displayName||member.username||entry.targetUid||"Unknown member";
        const action=entry.action==="granted"?"Badge granted":(entry.action==="revoked"?"Badge revoked":"Unknown action");
        return '<div class="admin-entry"><b>'+safe(action)+' · '+safe(memberName)+'</b><small>Member UID: '+safe(entry.targetUid||"Unavailable")+'</small><p>'+safe(entry.reason||"No reason recorded")+'</p><small>Admin UID: '+safe(entry.adminUid||"Unavailable")+' · '+safe(when(entry.createdAt))+'</small></div>';
      }).join("")||'<p class="muted">No manual verification changes have been recorded yet.</p>';
    }catch(err){
      if(count)count.textContent="—";
      host.innerHTML='<p class="muted">Could not load audit history: '+safe(err.message)+'</p>';
    }
  }
  adminPage.addEventListener("click",async e=>{
    if(!isAdmin)return;
    const manualGrant=e.target.closest("[data-admin-manual-verify]");
    const manualRevoke=e.target.closest("[data-admin-manual-revoke]");
    if(manualGrant||manualRevoke){
      const uid=(manualGrant||manualRevoke).dataset[manualGrant?"adminManualVerify":"adminManualRevoke"];
      const memberRef=db.collection("users").doc(uid);
      const reason=prompt(manualGrant?"Why should this member receive a free manual verification badge?":"Why is this manual verification badge being revoked?");
      if(reason===null)return;
      if(!reason.trim()){window.connectToast("Please enter a reason.");return;}
      if(reason.trim().length>500){window.connectToast("Please keep the reason under 500 characters.");return;}
      const action=manualGrant?"granted":"revoked";
      if(!confirm(manualGrant?"Grant this member a blue verification badge without a subscription?":"Revoke this manually granted verification badge?"))return;
      const button=manualGrant||manualRevoke;
      button.disabled=true;
      try{
        const current=await memberRef.get();
        if(!current.exists)throw new Error("Member account was not found.");
        const data=current.data();
        if(manualGrant&&data.verified===true)throw new Error("This member is already verified. Existing Premium verification cannot be changed here.");
        if(manualRevoke&&(data.verified!==true||data.verifiedSource!=="manual"))throw new Error("Only a manually granted badge can be revoked here.");
        const batch=db.batch();
        batch.update(memberRef,manualGrant
          ?{verified:true,verifiedAt:firebase.firestore.FieldValue.serverTimestamp(),verifiedBy:auth.currentUser.uid,verifiedSource:"manual",verifiedReason:reason.trim()}
          :{verified:false,verifiedAt:null,verifiedBy:null,verifiedSource:null,verifiedReason:null});
        const auditRef=db.collection("manualVerificationAudit").doc();
        batch.set(auditRef,{action,targetUid:uid,reason:reason.trim(),adminUid:auth.currentUser.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
        await batch.commit();
        await refresh();
        window.connectToast(manualGrant?"Manual verification badge granted. No subscription or payment was required.":"Manual verification badge revoked.");
      }catch(err){button.disabled=false;window.connectToast("Could not update verification: "+err.message);}
      return;
    }
    const accountButton=e.target.closest("[data-admin-account-action]");
    if(accountButton){
      const uid=accountButton.dataset.id,action=accountButton.dataset.adminAccountAction;
      if(uid===auth.currentUser.uid){window.connectToast("You cannot suspend your own administrator account.");return;}
      if(action==="suspend"){
        const reason=prompt("Why are you suspending this account? (This reason is visible to the member.)");
        if(reason===null)return;
        if(!reason.trim()){window.connectToast("Please enter a reason for the suspension.");return;}
        if(!confirm("Suspend this member's Connect Social account?"))return;
        accountButton.disabled=true;
        try{
          await db.collection("users").doc(uid).update({suspended:true,suspensionReason:reason.trim().slice(0,300),suspendedAt:firebase.firestore.FieldValue.serverTimestamp(),suspendedBy:auth.currentUser.uid});
          await refresh();
          window.connectToast("Account suspended. The member will be signed out and blocked from using the app.");
        }catch(err){accountButton.disabled=false;window.connectToast("Could not suspend account: "+err.message);}
      }else{
        if(!confirm("Restore this member's Connect Social account?"))return;
        accountButton.disabled=true;
        try{
          await db.collection("users").doc(uid).update({suspended:false,suspensionReason:"",suspendedAt:null,suspendedBy:null});
          await refresh();
          window.connectToast("Account restored. The member can sign in again.");
        }catch(err){accountButton.disabled=false;window.connectToast("Could not restore account: "+err.message);}
      }
      return;
    }
    const profileButton=e.target.closest("[data-admin-view-profile]");
    if(profileButton){
      if(typeof openPublicProfile==="function")openPublicProfile(profileButton.dataset.adminViewProfile);
      else window.connectToast("Profile viewer is not available. Please refresh the page.");
      return;
    }
    const b=e.target.closest("[data-admin-delete]");
    if(!b)return;
    const kind=b.dataset.adminDelete;
    if(!confirm("Remove this "+kind+" from Connect Social?"))return;
    b.disabled=true;
    try{await db.collection(kind==="post"?"posts":"stories").doc(b.dataset.id).delete();await refresh();}
    catch(err){b.disabled=false;window.connectToast("Could not remove content: "+err.message);}
  });
})();