// Admin dashboard — access is restricted by the signed-in Firebase UID and Firestore rules.
(function(){
  const ADMIN_UID="8Ec4cV787gMZLjlJTCL4CUXh9J03";
  const adminNav=document.getElementById("adminNav");
  const adminPage=document.getElementById("adminPage");
  const status=document.getElementById("adminCheckStatus");
  if(!adminNav||!adminPage){if(status)status.textContent="Admin check failed: dashboard elements are missing.";return;}
  if(status)status.textContent="Admin script loaded; checking signed-in account…";
  let isAdmin=false;
  const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const when=v=>v&&v.toDate?v.toDate().toLocaleString():"Date unavailable";
  function showAdmin(on){adminNav.classList.toggle("hidden",!on);if(!on&&adminPage&&!adminPage.classList.contains("hidden")){adminPage.classList.add("hidden");document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));const feed=document.getElementById("feedPage");if(feed)feed.classList.remove("hidden");}}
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
        const u=d.data();return '<div class="admin-entry"><b>'+safe(u.displayName||u.username||"Member")+'</b><small>@'+safe(u.username||"unknown")+' · '+(u.online?"Online":"Offline")+'</small><small>UID: '+safe(d.id)+'</small><button type="button" class="secondary" data-admin-view-profile="'+safe(d.id)+'">View profile</button></div>';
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