/* Connect Social Notification Center — in-app notifications and admin announcements. */
(function(){
  const host=document.getElementById("notifications");
  const page=document.getElementById("notificationsPage");
  if(!host||!page)return;
  let stop=null,docs=[],filter="all",selectionMode=false,selected=new Set(),profiles=new Map();
  const $id=id=>document.getElementById(id);
  const safe=typeof esc==="function"?esc:(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const labels={like:"Post activity",comment:"New comment",friend_request:"Friend request",friend_accepted:"Friend request accepted",message:"New message",follow:"New follower",story_view:"Story update",new_post:"New post from your connections",new_story:"New story from your connections",announcement:"Connect Social announcement",profile_update:"Profile update",security:"Account update"};
  const iconFor=type=>({like:"❤️",comment:"💬",friend_request:"👥",friend_accepted:"🤝",message:"✉️",follow:"➕",story_view:"⭕",new_post:"📝",new_story:"📸",announcement:"📣",profile_update:"👤",security:"🛡️"}[type]||"🔔");
  function when(value){try{if(!value)return "Just now";const date=value.toDate?value.toDate():new Date(value);return date.toLocaleString();}catch(e){return "Recently";}}
  function avatar(n){
    if(n.type==="announcement"||n.from===ADMIN_UID)return '<span class="notification-avatar notification-avatar-brand" aria-label="Connect Social">C•</span>';
    const p=profiles.get(n.from)||{};
    if(p.photoURL)return '<span class="notification-avatar"><img src="'+safe(p.photoURL)+'" alt=""></span>';
    const name=p.displayName||p.username||n.fromName||"Connect";
    return '<span class="notification-avatar notification-avatar-fallback">'+safe((name.trim()[0]||"U").toUpperCase())+'</span>';
  }
  function updateToolbar(){
    const count=$id("notificationSelectedCount"),bulk=$id("notificationBulkToolbar");
    if(count)count.textContent=String(selected.size);
    if(bulk)bulk.classList.toggle("hidden",!selectionMode);
    const selectBtn=$id("notificationSelectMode");
    if(selectBtn){selectBtn.textContent=selectionMode?"Cancel":"Select";selectBtn.setAttribute("aria-pressed",String(selectionMode));}
    let selectAllBtn=$id("notificationSelectAll");
    if(bulk&&!selectAllBtn){selectAllBtn=document.createElement("button");selectAllBtn.type="button";selectAllBtn.id="notificationSelectAll";selectAllBtn.className="secondary";selectAllBtn.textContent="Select all";bulk.insertBefore(selectAllBtn,bulk.querySelector("#notificationDeleteSelected"));}
    if(selectAllBtn){selectAllBtn.textContent=selectionMode&&selected.size===docs.length?"Clear selection":"Select all";selectAllBtn.disabled=!docs.length;}
    const deleteBtn=$id("notificationDeleteSelected");
    if(deleteBtn)deleteBtn.disabled=selected.size===0;
  }
  function render(){
    const visible=docs.filter(d=>{
      const n=d.data();
      if(filter==="unread")return n.read!==true;
      if(filter==="updates")return ["announcement","story_view","follow","new_post","new_story","profile_update","security"].includes(n.type);
      return true;
    });
    const unread=docs.filter(d=>d.data().read!==true).length;
    const badge=$id("notificationBadge"),mobileDot=$id("mobileNotificationBadge");
    if(badge){badge.textContent="";badge.classList.toggle("is-visible",unread>0);}
    if(mobileDot){mobileDot.textContent=unread>99?"99+":String(unread);mobileDot.classList.toggle("is-visible",unread>0);}
    document.querySelectorAll("[data-notification-filter]").forEach(b=>b.classList.toggle("active",b.dataset.notificationFilter===filter));
    const mark=$id("markAllRead");if(mark)mark.disabled=unread===0;
    if(!visible.length){
      host.innerHTML='<div class="notification-empty"><span>🔔</span><strong>'+(docs.length?"No notifications in this filter":"No notifications yet")+'</strong><p>'+(docs.length?"Try another tab to see more activity.":"When people interact with you or Connect Social shares an update, it will appear here.")+'</p></div>';
      updateToolbar();return;
    }
    host.innerHTML=visible.map(d=>{
      const n=d.data(),id=safe(d.id),type=n.type||"";
      const title=safe(n.title||labels[type]||"Connect Social update");
      const body=safe(n.message||n.text||"You have a new update.");
      const checked=selected.has(d.id);
      const preview=n.postPreview||"";
      return '<article class="notice notification-item '+(n.read?"read":"unread")+(checked?" selected":"")+(selectionMode?" selection-mode":"")+'" data-id="'+id+'" data-type="'+safe(type)+'" data-post-id="'+safe(n.postId||"")+'" data-story-id="'+safe(n.storyId||"")+'" data-request-id="'+safe(n.requestId||"")+'" data-from="'+safe(n.from||"")+'">'+
        '<div class="notification-select-slot '+(selectionMode?"":"hidden")+'"><input type="checkbox" data-notice-select="'+id+'" aria-label="Select notification" '+(checked?"checked":"")+'></div>'+
        avatar(n)+
        '<div class="notification-copy"><div class="notification-title">'+title+'</div><p>'+body+'</p>'+
        '<small>'+safe(n.fromName||((type==="announcement")?"Connect Social":"Connect member"))+' · '+safe(when(n.createdAt))+(n.read?"":" · <b>New</b>")+'</small>'+
        (n.bannerImageData?'<div class="notice-preview notification-banner-preview"><img src="'+safe(n.bannerImageData)+'" alt="Announcement banner"></div>':(preview||n.hasPhoto?'<div class="notice-preview">'+(preview?safe(preview):"")+(n.hasPhoto?'<span class="notice-photo-label">📷 Includes a photo</span>':"")+'</div>':""))+
        '</div><div class="notification-actions"><button type="button" class="notification-more" data-notice-menu="'+id+'" aria-label="Notification options" aria-expanded="false">⋮</button>'+
        '<div class="notice-menu hidden" data-notice-menu-panel="'+id+'">'+
        '<button type="button" data-notice-action="read" data-id="'+id+'">'+(n.read?"Already read":"Mark as read")+'</button>'+
        '<button type="button" data-notice-action="select" data-id="'+id+'">Select</button>'+
        '<button type="button" class="danger-text" data-notice-action="delete" data-id="'+id+'">Delete notification</button></div></div></article>';
    }).join("");
    updateToolbar();
  }
  async function hydrateProfiles(snapshotDocs){
    const ids=[...new Set(snapshotDocs.map(d=>d.data().from).filter(uid=>uid&&uid!==ADMIN_UID&&!profiles.has(uid)))];
    await Promise.all(ids.map(async uid=>{
      try{const snap=await db.collection("users").doc(uid).get();profiles.set(uid,snap.exists?snap.data():{});}
      catch(e){profiles.set(uid,{});}
    }));
    render();
  }
  function watch(){
    if(stop)stop();
    if(!me)return;
    stop=db.collection("notifications").where("to","==",me.uid).orderBy("createdAt","desc").limit(100).onSnapshot(s=>{
      docs=s.docs.filter(d=>{const n=d.data();return !(n.type==="message"&&(typeof chatPreferences!=="undefined"&&chatPreferences[n.from]?.muted));});
      selected=new Set([...selected].filter(id=>docs.some(d=>d.id===id)));
      render();hydrateProfiles(docs);
    },err=>{
      console.error("Notifications error:",err);
      host.innerHTML='<p class="muted">Could not load notifications: '+safe(err.message)+'</p>';
    });
  }
  window.connectWatchNotifications=watch;
  window.connectStopNotifications=()=>{if(stop){stop();stop=null;}docs=[];selected.clear();profiles.clear();};
  async function markOneRead(id){
    const d=docs.find(x=>x.id===id);if(d&&!d.data().read)await db.collection("notifications").doc(id).update({read:true});
  }
  async function deleteIds(ids){
    for(let i=0;i<ids.length;i+=400){
      const batch=db.batch();
      ids.slice(i,i+400).forEach(id=>batch.delete(db.collection("notifications").doc(id)));
      await batch.commit();
    }
  }
  async function deleteAll(){
    if(!me||!confirm("Delete all your notifications? This cannot be undone."))return;
    try{
      let snap;
      do{
        snap=await db.collection("notifications").where("to","==",me.uid).limit(400).get();
        if(!snap.empty){const batch=db.batch();snap.docs.forEach(d=>batch.delete(d.ref));await batch.commit();}
      }while(!snap.empty);
      selected.clear();selectionMode=false;
    }catch(err){window.connectToast("Could not delete all notifications: "+err.message);}
  }
  async function markAllRead(){
    if(!me)return;
    try{
      let snap;
      do{
        snap=await db.collection("notifications").where("to","==",me.uid).where("read","==",false).limit(400).get();
        if(!snap.empty){const batch=db.batch();snap.docs.forEach(d=>batch.update(d.ref,{read:true}));await batch.commit();}
      }while(!snap.empty);
    }catch(err){window.connectToast("Could not mark notifications as read: "+err.message);}
  }
  function closeNotificationDetails(){const modal=document.getElementById("notificationDetailModal");if(modal)modal.remove();}
  async function showNotificationDetails(n){
    closeNotificationDetails();
    const isAnnouncement=n.type==="announcement";
    let adminProfile={};
    if(isAnnouncement){
      try{
        const adminSnap=await db.collection("users").doc(ADMIN_UID).get();
        if(adminSnap.exists)adminProfile=adminSnap.data()||{};
      }catch(err){console.warn("Could not load admin profile for announcement:",err);}
    }
    const modal=document.createElement("div");
    modal.id="notificationDetailModal";
    modal.className="notification-detail-backdrop"+(isAnnouncement?" announcement-detail-fullscreen":"");
    const panel=document.createElement("section");
    panel.className="notification-detail-panel";
    panel.setAttribute("role","dialog");
    panel.setAttribute("aria-modal","true");
    panel.setAttribute("aria-label",isAnnouncement?"Announcement":"Notification details");

    const head=document.createElement("div");
    head.className="notification-detail-head";
    const close=document.createElement("button");
    close.type="button";
    close.className="notification-detail-close";
    close.setAttribute("aria-label","Back to notifications");
    close.innerHTML='<span aria-hidden="true">←</span>';
    close.addEventListener("click",closeNotificationDetails);
    const heading=document.createElement("span");
    heading.className="notification-detail-kicker";
    heading.textContent=isAnnouncement?"CONNECT SOCIAL NEWS":"Notification details";
    head.append(close,heading);

    const senderRow=document.createElement("div");
    senderRow.className="notification-detail-sender-row";
    const avatar=document.createElement("div");
    avatar.className="notification-detail-admin-avatar";
    if(isAnnouncement&&adminProfile.photoURL){
      const photo=document.createElement("img");
      photo.src=adminProfile.photoURL;
      photo.alt="Connect Social Admin profile";
      avatar.append(photo);
    }else{
      avatar.textContent=isAnnouncement?"C•":"🔔";
    }
    const senderWrap=document.createElement("div");
    senderWrap.className="notification-detail-sender-wrap";
    const sender=document.createElement("strong");
    sender.className="notification-detail-sender";
    sender.textContent=isAnnouncement?(adminProfile.displayName||"Connect Social Admin"):(n.fromName||"Connect Social");
    senderWrap.append(sender);
    if(isAnnouncement){
      const official=document.createElement("span");
      official.className="notification-detail-official";
      official.innerHTML='<span class="notification-detail-verified">✓</span> Official Connect Social account';
      senderWrap.append(official);
    }
    senderRow.append(avatar,senderWrap);

    const stamp=document.createElement("small");
    stamp.className="notification-detail-date";
    stamp.textContent=when(n.createdAt);
    const title=document.createElement("h3");
    title.className="notification-detail-title";
    title.textContent=n.title||labels[n.type]||"Connect Social update";
    const message=document.createElement("div");
    message.className="notification-detail-message";
    message.textContent=n.message||n.text||"You have a new update.";
    const footer=document.createElement("div");
    footer.className="notification-detail-footer";
    const footerText=document.createElement("span");
    footerText.textContent=isAnnouncement?"OFFICIALLY SENT BY CONNECT SOCIAL":"Connect Social notification";
    const read=document.createElement("span");
    read.className="notification-detail-read";
    read.textContent="✓✓  Read";
    footer.append(footerText,read);

    if(isAnnouncement&&n.bannerImageData){
      const banner=document.createElement("img");
      banner.className="notification-detail-banner";
      banner.src=n.bannerImageData;
      banner.alt="Connect Social announcement banner";
      panel.append(head,senderRow,banner,stamp,title,message,footer);
    }else{
      panel.append(head,senderRow,stamp,title,message,footer);
    }
    modal.append(panel);
    modal.addEventListener("click",e=>{if(e.target===modal)closeNotificationDetails();});
    const onKey=e=>{
      if(e.key==="Escape"){
        closeNotificationDetails();
        document.removeEventListener("keydown",onKey);
      }
    };
    document.addEventListener("keydown",onKey);
    document.body.append(modal);
    close.focus();
  }
  async function openPostNotification(postId){
    if(!postId){window.connectToast("This notification does not contain a post link.");return;}
    setPage("feed");
    let post=document.getElementById("post-"+postId);
    if(!post){
      const snap=await db.collection("posts").doc(postId).get();
      if(!snap.exists){window.connectToast("This post is no longer available.");return;}
      const owner=snap.data().uid;
      if(owner&&typeof openPublicProfile==="function")await openPublicProfile(owner);
      post=document.getElementById("post-"+postId);
    }
    if(post)post.scrollIntoView({behavior:"smooth",block:"center"});
    else window.connectToast("The post exists, but it is not currently displayed in the feed.");
  }
  async function openStoryNotification(storyId){
    if(!storyId){window.connectToast("This notification does not contain a story link.");return;}
    const ref=db.collection("stories").doc(storyId),snap=await ref.get();
    if(!snap.exists){window.connectToast("This story is no longer available.");return;}
    const story=snap.data();
    if(!story.createdAt||story.createdAt.toMillis()<=Date.now()-24*60*60*1000){window.connectToast("This story has expired.");return;}
    setPage("feed");
    if(story.uid!==me.uid){
      const viewRef=ref.collection("views").doc(me.uid),viewSnap=await viewRef.get();
      if(!viewSnap.exists){await viewRef.set({uid:me.uid,createdAt:serverTime()});await notify(story.uid,"story_view",profile.displayName+" viewed your story.",profile.displayName,null,{storyId});}
    }else{
      const viewsSnap=await ref.collection("views").orderBy("createdAt","desc").get();
      const viewers=await Promise.all(viewsSnap.docs.map(async d=>{const v=await db.collection("users").doc(d.id).get();const p=v.exists?v.data():{};return '<div class="story-viewer-row"><span>'+safe(p.displayName||p.username||"User")+'</span></div>'; }));
      $id("storyViews")?.classList.remove("hidden");if($id("storyViewersList"))$id("storyViewersList").innerHTML=viewers.join("")||"No views yet.";
    }
    $id("viewStoryImage").src="data:image/jpeg;base64,"+story.imageData;
    $id("viewStoryName").textContent=story.displayName||story.username||"Story";
    $id("storyViewer").classList.remove("hidden");
  }
  async function openNotification(row){
    const id=row.dataset.id,type=row.dataset.type,from=row.dataset.from,postId=row.dataset.postId,storyId=row.dataset.storyId;
    const doc=docs.find(d=>d.id===id),n=doc?doc.data():{};
    await markOneRead(id);
    if(type==="announcement"){await showNotificationDetails(n);}
    else if(type==="like"||type==="comment"||type==="new_post"){await openPostNotification(postId);}
    else if(type==="new_story"||type==="story_view"){await openStoryNotification(storyId);}
    else if(type==="message"&&from){
      if(typeof openFriendChat==="function")await openFriendChat(from);
      else{setPage("chats");window.connectToast("Open the conversation from your Messages list.");}
    }else if(type==="friend_request"||type==="friend_accepted"||type==="follow"){
      if(from&&typeof openPublicProfile==="function")await openPublicProfile(from);
      else setPage("friends");
    }else if(type==="profile_update"||type==="security"){setPage("profile");}
    else{await showNotificationDetails(n);}
  }
  host.onclick=async e=>{
    const menuButton=e.target.closest("[data-notice-menu]");
    if(menuButton){const id=menuButton.dataset.noticeMenu,panel=host.querySelector('[data-notice-menu-panel="'+CSS.escape(id)+'"]');host.querySelectorAll(".notice-menu").forEach(m=>{if(m!==panel)m.classList.add("hidden");});if(panel)panel.classList.toggle("hidden");menuButton.setAttribute("aria-expanded",String(panel&&!panel.classList.contains("hidden")));return;}
    const action=e.target.closest("[data-notice-action]");
    if(action){
      const id=action.dataset.id;
      try{
        if(action.dataset.noticeAction==="read")await markOneRead(id);
        else if(action.dataset.noticeAction==="select"){selectionMode=true;selected.add(id);render();}
        else if(action.dataset.noticeAction==="delete"){await db.collection("notifications").doc(id).delete();selected.delete(id);}
      }catch(err){window.connectToast("Notification action failed: "+err.message);}
      return;
    }
    if(e.target.closest("button,input"))return;
    const row=e.target.closest(".notification-item");if(!row)return;
    try{await openNotification(row);}catch(err){window.connectToast("Could not open notification: "+err.message);}
  };
  host.onchange=e=>{
    const input=e.target.closest("[data-notice-select]");if(!input)return;
    if(input.checked)selected.add(input.dataset.noticeSelect);else selected.delete(input.dataset.noticeSelect);
    render();
  };
  page.addEventListener("click",async e=>{
    const tab=e.target.closest("[data-notification-filter]");
    if(tab){filter=tab.dataset.notificationFilter;render();return;}
    if(e.target.closest("#notificationSelectMode")){selectionMode=!selectionMode;if(!selectionMode)selected.clear();render();return;}
    if(e.target.closest("#notificationDeleteSelected")){
      if(!selected.size)return;
      if(!confirm("Delete the selected notifications?"))return;
      try{await deleteIds([...selected]);selected.clear();selectionMode=false;render();}catch(err){window.connectToast("Could not delete selected notifications: "+err.message);}return;
    }
    if(e.target.closest("#notificationSelectAll")){if(selectionMode&&selected.size===docs.length){selected.clear();}else{selectionMode=true;docs.forEach(d=>selected.add(d.id));}render();return;}
    if(e.target.closest("#notificationDeleteAll")){await deleteAll();return;}
  });
  const markButton=$id("markAllRead");if(markButton)markButton.onclick=markAllRead;

  const adminCard=$id("adminNotificationCard");
  const form=$id("adminNotificationForm");
  const audience=$id("adminNotificationAudience");
  const memberSelect=$id("adminNotificationMember");
  const status=$id("adminNotificationStatus");
  const history=$id("adminNotificationHistory");
  const imageInput=$id("adminNotificationImage");
  const imagePreview=$id("adminNotificationImagePreview");
  const imagePreviewImg=$id("adminNotificationImagePreviewImg");
  const previewPanel=$id("adminNotificationPreview");
  const previewImage=$id("adminNotificationPreviewImg");
  let bannerImageData="";
  let adminReady=false;
  function adminMessage(message,isError=false){if(status){status.textContent=message;status.classList.toggle("error",isError);}}
  async function getAllUsers(){
    const all=[];let query=db.collection("users").orderBy(firebase.firestore.FieldPath.documentId()).limit(400);
    while(true){const snap=await query.get();all.push(...snap.docs);if(snap.size<400)break;query=query.startAfter(snap.docs[snap.docs.length-1]);}
    return all;
  }
  async function loadRecipients(){
    if(!me||me.uid!==ADMIN_UID)return;
    if(memberSelect)memberSelect.innerHTML='<option value="">Loading members…</option>';
    try{
      const userDocs=await getAllUsers();
      const options=userDocs.filter(d=>d.id!==ADMIN_UID&&d.data().suspended!==true).map(d=>{
        const u=d.data(),name=u.displayName||u.username||"Member";
        return '<option value="'+safe(d.id)+'">'+safe(name)+(u.username?" (@"+safe(u.username)+")":"")+'</option>';
      });
      if(memberSelect)memberSelect.innerHTML='<option value="">Choose a member</option>'+options.join("");
      if(!options.length&&memberSelect)memberSelect.innerHTML='<option value="">No active members found</option>';
    }catch(err){if(memberSelect)memberSelect.innerHTML='<option value="">Could not load members</option>';adminMessage("Could not load recipients: "+err.message,true);}
  }
  async function loadHistory(){
    if(!history||!me||me.uid!==ADMIN_UID)return;
    try{
      const snap=await db.collection("notificationBroadcasts").orderBy("createdAt","desc").limit(10).get();
      history.innerHTML=snap.docs.map(d=>{
        const n=d.data();
        return '<div class="admin-notification-history-item">'+(n.bannerImageData?'<img class="admin-notification-history-image" src="'+safe(n.bannerImageData)+'" alt="Announcement banner">':'')+'<b>'+safe(n.title||"Announcement")+'</b><p>'+safe(n.message||"")+'</p><small>'+safe(n.recipientCount||0)+' recipients · '+safe(when(n.createdAt))+'</small></div>';
      }).join("")||'<p class="muted">No announcements sent yet.</p>';
    }catch(err){history.innerHTML='<p class="muted">Could not load delivery history: '+safe(err.message)+'</p>';}
  }
  function updateAudience(){if(memberSelect)memberSelect.classList.toggle("hidden",!audience||audience.value!=="member");}
  function updateAnnouncementPreview(){
    const title=$id("adminNotificationTitle")?.value.trim()||"Big updates are here!";
    const message=$id("adminNotificationMessage")?.value.trim()||"Your announcement message will appear here.";
    const previewTitle=$id("adminNotificationPreviewTitle"),previewMessage=$id("adminNotificationPreviewMessage");
    if(previewTitle)previewTitle.textContent=title;
    if(previewMessage)previewMessage.textContent=message;
    if(previewImage){previewImage.src=bannerImageData;previewImage.classList.toggle("hidden",!bannerImageData);}
  }
  function compressAnnouncementImage(file){
    return new Promise((resolve,reject)=>{
      if(!file||!file.type.startsWith("image/")){reject(new Error("Choose a valid image file."));return;}
      const reader=new FileReader();
      reader.onerror=()=>reject(new Error("Could not read that image."));
      reader.onload=()=>{
        const img=new Image();
        img.onerror=()=>reject(new Error("Could not open that image."));
        img.onload=()=>{
          const scale=Math.min(1,1200/img.width,675/img.height);
          const canvas=document.createElement("canvas");
          canvas.width=Math.max(1,Math.round(img.width*scale));
          canvas.height=Math.max(1,Math.round(img.height*scale));
          const ctx=canvas.getContext("2d");
          if(!ctx){reject(new Error("Image preview is not supported in this browser."));return;}
          ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(img,0,0,canvas.width,canvas.height);
          let quality=.82,data=canvas.toDataURL("image/jpeg",quality);
          while(data.length>280000&&quality>.42){quality-=.08;data=canvas.toDataURL("image/jpeg",quality);}
          if(data.length>300000){reject(new Error("That image is too large. Please choose a smaller image."));return;}
          resolve(data);
        };
        img.src=reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  if(imageInput)imageInput.addEventListener("change",async()=>{
    const file=imageInput.files&&imageInput.files[0];if(!file)return;
    adminMessage("Preparing banner image…");
    try{
      bannerImageData=await compressAnnouncementImage(file);
      if(imagePreviewImg)imagePreviewImg.src=bannerImageData;
      if(imagePreview)imagePreview.classList.remove("hidden");
      updateAnnouncementPreview();
      adminMessage("Banner image ready.");
    }catch(err){bannerImageData="";imageInput.value="";if(imagePreview)imagePreview.classList.add("hidden");adminMessage(err.message,true);}
  });
  if($id("adminNotificationRemoveImage"))$id("adminNotificationRemoveImage").addEventListener("click",()=>{
    bannerImageData="";if(imageInput)imageInput.value="";if(imagePreview)imagePreview.classList.add("hidden");updateAnnouncementPreview();adminMessage("Banner image removed.");
  });
  if($id("adminNotificationPreviewButton"))$id("adminNotificationPreviewButton").addEventListener("click",()=>{
    updateAnnouncementPreview();if(previewPanel)previewPanel.classList.toggle("hidden");
  });
  [$id("adminNotificationTitle"),$id("adminNotificationMessage")].forEach(input=>input?.addEventListener("input",updateAnnouncementPreview));
  if(audience)audience.addEventListener("change",updateAudience);
  if(form)form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!me||me.uid!==ADMIN_UID){adminMessage("Administrator access required.",true);return;}
    const title=$id("adminNotificationTitle").value.trim();
    const message=$id("adminNotificationMessage").value.trim();
    if(!title||!message){adminMessage("Enter a title and message before sending.",true);return;}
    const mode=audience?.value||"all";
    const button=form.querySelector('button[type="submit"]');
    if(button)button.disabled=true;
    adminMessage("Preparing recipients…");
    try{
      let recipients=[];
      if(mode==="member"){
        const uid=memberSelect?.value;
        if(!uid)throw new Error("Choose a member first.");
        const member=await db.collection("users").doc(uid).get();
        if(!member.exists||member.data().suspended===true)throw new Error("That member is unavailable.");
        recipients=[uid];
      }else{
        const members=await getAllUsers();
        recipients=members.filter(d=>d.id!==ADMIN_UID&&d.data().suspended!==true).map(d=>d.id);
      }
      if(!recipients.length)throw new Error("There are no active recipients.");
      let sent=0;
      for(let i=0;i<recipients.length;i+=20){
        const batch=recipients.slice(i,i+20);
        await Promise.all(batch.map(uid=>db.collection("notifications").add({
          to:uid,type:"announcement",title,message,text:message,from:me.uid,fromName:"Connect Social",read:false,createdAt:serverTime(),...(bannerImageData?{bannerImageData}: {})
        })));
        sent+=batch.length;
        adminMessage("Sending… "+sent+" of "+recipients.length);
      }
      await db.collection("notificationBroadcasts").add({
        adminUid:me.uid,title,message,recipientCount:sent,audience:mode,createdAt:serverTime(),...(bannerImageData?{bannerImageData}: {})
      });
      form.reset();bannerImageData="";if(imagePreview)imagePreview.classList.add("hidden");if(previewPanel)previewPanel.classList.add("hidden");updateAudience();updateAnnouncementPreview();
      adminMessage("Notification sent successfully to "+sent+" member"+(sent===1?"":"s")+".");
      await loadHistory();
    }catch(err){adminMessage("Could not complete sending: "+err.message,true);}
    finally{if(button)button.disabled=false;}
  });
  if($id("adminNotificationHistoryRefresh"))$id("adminNotificationHistoryRefresh").addEventListener("click",loadHistory);
  auth.onAuthStateChanged(user=>{
    adminReady=!!user&&user.uid===ADMIN_UID;
    if(adminCard)adminCard.classList.toggle("hidden",!adminReady);
    if(adminReady){loadRecipients();loadHistory();}
  });
  if(audience)updateAudience();
})();