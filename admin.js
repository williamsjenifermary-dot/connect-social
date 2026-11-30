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
      document.getElementById("adminPostCount").textContent=posts.size;
      document.getElementById("adminStoryCount").textContent=stories.size;
      document.getElementById("adminMembers").innerHTML=users.docs.map(d=>{
        const u=d.data(),suspended=u.suspended===true;return '<div class="admin-entry"><b>'+safe(u.displayName||u.username||"Member")+'</b><small>@'+safe(u.username||"unknown")+' · '+(u.online?"Online":"Offline")+'</small><small>Account: '+(suspended?'SUSPENDED':'Active')+'</small>'+(suspended&&u.suspensionReason?'<small>Reason: '+safe(u.suspensionReason)+'</small>':'')+'<small>UID: '+safe(d.id)+'</small><button type="button" class="secondary" data-admin-view-profile="'+safe(d.id)+'">View profile</button><button type="button" class="secondary" data-admin-account-action="'+(suspended?'restore':'suspend')+'" data-id="'+safe(d.id)+'" '+(d.id===auth.currentUser.uid?'disabled':'')+'>'+(suspended?'Restore account':'Suspend account')+'</button></div>';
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
  adminPage.addEventListener("click",async e=>{
    if(!isAdmin)return;
    const accountButton=e.target.closest("[data-admin-account-action]");
    if(accountButton){
      const uid=accountButton.dataset.id,action=accountButton.dataset.adminAccountAction;
      if(uid===auth.currentUser.uid){alert("You cannot suspend your own administrator account.");return;}
      if(action==="suspend"){
        const reason=prompt("Why are you suspending this account? (This reason is visible to the member.)");
        if(reason===null)return;
        if(!reason.trim()){alert("Please enter a reason for the suspension.");return;}
        if(!confirm("Suspend this member's Connect Social account?"))return;
        accountButton.disabled=true;
        try{
          await db.collection("users").doc(uid).update({suspended:true,suspensionReason:reason.trim().slice(0,300),suspendedAt:firebase.firestore.FieldValue.serverTimestamp(),suspendedBy:auth.currentUser.uid});
          await refresh();
          alert("Account suspended. The member will be signed out and blocked from using the app.");
        }catch(err){accountButton.disabled=false;alert("Could not suspend account: "+err.message);}
      }else{
        if(!confirm("Restore this member's Connect Social account?"))return;
        accountButton.disabled=true;
        try{
          await db.collection("users").doc(uid).update({suspended:false,suspensionReason:"",suspendedAt:null,suspendedBy:null});
          await refresh();
          alert("Account restored. The member can sign in again.");
        }catch(err){accountButton.disabled=false;alert("Could not restore account: "+err.message);}
      }
      return;
    }
    const profileButton=e.target.closest("[data-admin-view-profile]");
    if(profileButton){
      if(typeof openPublicProfile==="function")openPublicProfile(profileButton.dataset.adminViewProfile);
      else alert("Profile viewer is not available. Please refresh the page.");
      return;
    }
    const b=e.target.closest("[data-admin-delete]");
    if(!b)return;
    const kind=b.dataset.adminDelete;
    if(!confirm("Remove this "+kind+" from Connect Social?"))return;
    b.disabled=true;
    try{await db.collection(kind==="post"?"posts":"stories").doc(b.dataset.id).delete();await refresh();}
    catch(err){b.disabled=false;alert("Could not remove content: "+err.message);}
  });
})();