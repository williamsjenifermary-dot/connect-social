// Connect Social Report Center and Support Chat
(function(){
 const ADMIN_UID="8Ec4cV787gMZJljJTCL4CUXh9J03";
 const $=id=>document.getElementById(id);
 const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
 const stamp=v=>v&&v.toDate?v.toDate().toLocaleString():"Just now";
 let user=null,isAdmin=false,stopUserMessages=null,stopAdminMessages=null;
 auth.onAuthStateChanged(u=>{user=u;isAdmin=!!u&&u.uid===ADMIN_UID;if(!u){if(stopUserMessages)stopUserMessages();if(stopAdminMessages)stopAdminMessages();}});
 document.querySelectorAll('.nav[data-page="support"]').forEach(b=>b.addEventListener("click",()=>openUserSupport()));
 $("reportForm").addEventListener("submit",async e=>{e.preventDefault();if(!user)return;const btn=e.submitter;btn.disabled=true;$("reportStatus").textContent="Submitting…";try{await db.collection("reports").add({uid:user.uid,email:user.email||"",category:$("reportCategory").value,target:$("reportTarget").value.trim(),details:$("reportDetails").value.trim(),status:"open",createdAt:firebase.firestore.FieldValue.serverTimestamp()});$("reportForm").reset();$("reportStatus").textContent="Report submitted. Thank you for helping keep Connect safe.";}catch(err){$("reportStatus").textContent="Could not submit: "+err.message;}finally{btn.disabled=false;}});
 function drawMessages(s,admin){$("supportMessages").innerHTML=s.docs.map(d=>{const m=d.data(),mine=m.uid===user.uid;return '<div class="support-message '+(mine?"mine":"")+'">'+safe(m.text)+'<small>'+(mine?"You":(admin?"Member":"Connect Support"))+' · '+safe(stamp(m.createdAt))+'</small></div>';}).join("")||'<p class="muted">No messages yet. Send a message to start.</p>';$("supportMessages").scrollTop=$("supportMessages").scrollHeight;}
 async function openUserSupport(){if(!user)return;if(stopUserMessages)stopUserMessages();const ref=db.collection("supportThreads").doc(user.uid);try{const snap=await ref.get();if(!snap.exists)await ref.set({uid:user.uid,members:[user.uid,ADMIN_UID],createdAt:firebase.firestore.FieldValue.serverTimestamp()});stopUserMessages=ref.collection("messages").orderBy("createdAt","asc").limit(100).onSnapshot(s=>drawMessages(s,false),err=>$("supportStatus").textContent="Chat unavailable: "+err.message);}catch(err){$("supportStatus").textContent="Could not open support: "+err.message;}}
 $("supportForm").addEventListener("submit",async e=>{e.preventDefault();if(!user)return;const text=$("supportInput").value.trim();if(!text)return;const btn=e.submitter;btn.disabled=true;try{const ref=db.collection("supportThreads").doc(user.uid),snap=await ref.get();if(!snap.exists)await ref.set({uid:user.uid,members:[user.uid,ADMIN_UID],createdAt:firebase.firestore.FieldValue.serverTimestamp()});await ref.collection("messages").add({uid:user.uid,text,createdAt:firebase.firestore.FieldValue.serverTimestamp()});$("supportInput").value="";$("supportStatus").textContent="Message sent. Replies will appear here.";}catch(err){$("supportStatus").textContent="Could not send: "+err.message;}finally{btn.disabled=false;}});
 const adminPage=$("adminPage");
 if(adminPage)adminPage.addEventListener("click",async e=>{
   const rb=e.target.closest("[data-report-id]");
   if(!rb)return;
   user=auth.currentUser;
   isAdmin=!!user&&user.uid===ADMIN_UID;
   if(!isAdmin){$("adminReports").textContent="Admin session expired. Please sign in again.";return;}
   if(rb){
     rb.disabled=true;
     rb.textContent="Saving…";
     try{
       await db.collection("reports").doc(rb.dataset.reportId).update({
         status:"reviewed",
         reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),
         reviewedBy:user.uid
       });
       await loadReports();
     }catch(err){
       rb.disabled=false;
       rb.textContent="Try again";
       const note=document.createElement("p");
       note.className="muted";
       note.textContent="Could not mark report reviewed: "+err.message;
       $("adminReports").prepend(note);
     }
     return;
   }
 });
 window.connectLoadAdminPanels=authorized=>{if(authorized===true){isAdmin=true;loadReports();loadInbox();return;}isAdmin=!!auth.currentUser&&auth.currentUser.uid===ADMIN_UID;if(isAdmin){loadReports();loadInbox();}else{$("adminReports").textContent="Admin access not detected. Please sign in with the configured admin account.";}};
 const adminNav=$("adminNav");if(adminNav)adminNav.addEventListener("click",()=>{if(isAdmin)window.connectLoadAdminPanels();});
 async function loadReports(){if(!isAdmin){$("adminReports").textContent="Admin access not detected.";return;} $("adminReports").textContent="Checking reports…";try{const s=await db.collection("reports").orderBy("createdAt","desc").limit(50).get();$("adminReports").innerHTML=s.docs.map(d=>{const r=d.data();return '<div class="report-entry"><b>'+safe(r.category)+' · '+safe(r.status)+'</b><small>'+safe(r.email||r.uid)+' · '+safe(stamp(r.createdAt))+'</small><p>'+safe(r.details)+'</p>'+(r.target?'<small>Target: '+safe(r.target)+'</small>':'')+(r.status==="open"?'<button class="secondary" data-report-id="'+d.id+'">Mark reviewed</button>':'')+'</div>';}).join("")||'<p class="muted">No reports yet.</p>';}catch(err){$("adminReports").textContent="Could not load reports: "+err.message;}}
 async function loadInbox(){
   if(!isAdmin){$("adminSupport").textContent="Admin access not detected.";return;}
   $("adminSupport").textContent="Checking support inbox…";
   try{
     const snap=await db.collection("supportThreads").limit(100).get();
     $("adminSupport").innerHTML=snap.docs.map(d=>'<div class="support-thread-entry"><b>Member: '+safe(d.id)+'</b> <button type="button" class="secondary" data-support-user="'+safe(d.id)+'">Open conversation</button></div>').join("")||'<p class="muted">No support conversations yet.</p>';
     $("adminSupport").querySelectorAll("[data-support-user]").forEach(btn=>btn.addEventListener("click",()=>openAdminThread(btn.dataset.supportUser)));
   }catch(err){$("adminSupport").textContent="Could not load inbox: "+err.message;}
 }
 async function openAdminThread(uid){
   const activeUser=auth.currentUser||user;
   const area=$("adminSupport");
   if(!activeUser||activeUser.uid!==ADMIN_UID){area.textContent="Admin session unavailable. Please sign in again.";return;}
   user=activeUser;isAdmin=true;
   if(stopAdminMessages)stopAdminMessages();
   area.innerHTML='<h3>Support conversation</h3><div id="adminThreadMessages" class="support-messages">Loading messages…</div><form id="adminReplyForm" class="support-form"><textarea id="adminReplyText" maxlength="1200" required placeholder="Write a reply…"></textarea><button class="primary" type="submit">Send reply</button></form><button id="backSupportInbox" class="secondary" type="button">Back to inbox</button>';
   const box=$("adminThreadMessages");
   const threadRef=db.collection("supportThreads").doc(uid);
   try{const threadSnap=await threadRef.get();if(!threadSnap.exists){area.textContent="This support conversation could not be found.";return;}}catch(err){area.textContent="Could not open conversation: "+err.message;return;}
   const ref=threadRef.collection("messages");
   stopAdminMessages=ref.orderBy("createdAt","asc").limit(100).onSnapshot(s=>{
     box.innerHTML=s.docs.map(d=>{
       const m=d.data();
       return '<div class="support-message '+(m.uid===user.uid?"mine":"")+'">'+safe(m.text)+'<small>'+(m.uid===user.uid?"Admin":"Member")+' · '+safe(stamp(m.createdAt))+'</small></div>';
     }).join("")||'<p class="muted">No messages in this conversation yet.</p>';
     box.scrollTop=box.scrollHeight;
   },err=>{box.textContent="Could not load conversation: "+err.message;});
   $("backSupportInbox").onclick=()=>{if(stopAdminMessages)stopAdminMessages();stopAdminMessages=null;loadInbox();};
   $("adminReplyForm").onsubmit=async e=>{
     e.preventDefault();
     const activeReplyUser=auth.currentUser||user;
     if(!activeReplyUser||activeReplyUser.uid!==ADMIN_UID){$("adminThreadMessages").textContent="Admin session unavailable. Please sign in again.";return;}
     user=activeReplyUser;
     const text=$("adminReplyText").value.trim();
     if(!text)return;
     const btn=e.submitter;
     if(btn)btn.disabled=true;
     try{
       await ref.add({uid:user.uid,text,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
       $("adminReplyText").value="";
     }catch(err){
       box.textContent="Could not send reply: "+err.message;
     }finally{if(btn)btn.disabled=false;}
   };
 }
})();