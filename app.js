/* <!-- v5 stories --> */
const $ = s => document.querySelector(s);
const auth=firebase.auth(), db=firebase.firestore(), storage=firebase.storage();
const serverTime=firebase.firestore.FieldValue.serverTimestamp;
let selectionMode=false, selectedMessageIds=new Set(), mode="login", phoneConfirmation=null, recaptchaVerifier=null, pendingSignupUsername="", emailCodeSent=false, emailCodeVerified=false, dobCompleted=false, phoneSignupVerified=false, pendingPhoneUser=null, pendingBirth=null, emailCodeAddress="", me=null, profile=null, activeFriend=null, selectedPostImage="", stopPosts=null, stopMessages=null, stopTyping=null, stopRequests=null, stopFriends=null, stopNotifications=null, stopSearch=null, stopAccountStatus=null, typingHideTimer=null, typingTimer=null, commentStops=[];
const cleanName=s=>s.trim().toLowerCase().replace(/[^a-z0-9._-]/g,"").slice(0,24);
const emailFor=s=>cleanName(s)+"@connect-app.local";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const initials=s=>(s||"?").slice(0,1).toUpperCase();
const ADMIN_UID="8Ec4cV787gMZLjlJTCL4CUXh9J03";
function verifiedName(uid,name,isVerified=false){const verified=isVerified===true||String(isVerified??"").trim().toLowerCase()==="true";return esc(name)+(verified?' <svg class="verified-badge" viewBox="0 0 20 20" role="img" aria-label="Verified admin" title="Verified admin"><path fill="#1877F2" d="M10 0.8l2.1 1.2 2.4-.2 1.2 2.1 2.1 1.2-.2 2.4 1.2 2.1-1.2 2.1.2 2.4-2.1 1.2-1.2 2.1-2.4-.2L10 19.2l-2.1-1.2-2.4.2-1.2-2.1-2.1-1.2.2-2.4L1.2 10l1.2-2.1-.2-2.4 2.1-1.2 1.2-2.1 2.4.2z"/><path d="M5.8 10.2l2.7 2.6 5.7-5.8" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>':"");}
const show=(el,on)=>{if(el)el.classList.toggle("hidden",!on);};
const setRequired=(selector,value)=>{const el=$(selector);if(el)el.required=!!value;};
function note(id,msg){$(id).textContent=msg;}
function isOfflineError(err){const c=String(err&&err.code||"").toLowerCase(),m=String(err&&err.message||"").toLowerCase();return !navigator.onLine||c.includes("unavailable")||m.includes("client is offline")||m.includes("network")||m.includes("offline");}
function connectToast(message,options){options=options||{};let host=document.getElementById("connectToastHost");if(!host){host=document.createElement("div");host.id="connectToastHost";host.setAttribute("role","status");host.setAttribute("aria-live","polite");document.body.appendChild(host);}host.replaceChildren();const card=document.createElement("div");card.className="connect-toast";const copy=document.createElement("span");const safe=String(message||"Something went wrong.");copy.textContent=(/firebase|firestore|failed to get document|check firebase setup|https?:|permission-denied|permission|auth\/|unavailable|deadline-exceeded|internal error/i.test(safe)||isOfflineError(options.error))?"You are offline. Please check your connection and try again.":safe;card.appendChild(copy);if(options.retry){const b=document.createElement("button");b.type="button";b.className="connect-toast-retry";b.textContent="Retry";b.addEventListener("click",()=>{host.replaceChildren();options.retry();});card.appendChild(b);}host.appendChild(card);clearTimeout(window.connectToastTimer);window.connectToastTimer=setTimeout(()=>host.replaceChildren(),options.retry?9000:3500);}
window.connectToast=connectToast;
function ensureNetworkBanner(){let b=document.getElementById("connectOfflineBanner");if(!b){b=document.createElement("div");b.id="connectOfflineBanner";b.innerHTML='<span class="offline-wifi-icon" aria-hidden="true">⌁</span><span>No connection — You are offline, check your internet.</span>';document.body.prepend(b);}const off=!navigator.onLine;b.classList.toggle("visible",off);const login=$("#authSubmit");if(login){login.classList.toggle("offline-login-disabled",off);login.setAttribute("aria-disabled",String(off));login.title=off?"You are offline — turn on internet to login":"";}return off;}
window.addEventListener("online",()=>{ensureNetworkBanner();connectToast("Connection restored.");});
window.addEventListener("offline",ensureNetworkBanner);
document.addEventListener("click",e=>{const b=e.target.closest("#authSubmit");if(b&&!navigator.onLine){e.preventDefault();e.stopImmediatePropagation();connectToast("You are offline — turn on internet to login");}},true);
ensureNetworkBanner();

function captionMarkup(value){const text=String(value||"");return '<div class="post-caption-wrap"><div class="post-caption is-collapsed">'+esc(text)+'</div>'+(text?'<button type="button" class="see-more-btn" data-caption-toggle aria-expanded="false" hidden>... See more ∨</button>':"")+'</div>';}
function refreshCaptionToggles(root=document){
  const wraps=[];
  if(root&&root.matches&&root.matches(".post-caption-wrap"))wraps.push(root);
  if(root&&root.querySelectorAll)wraps.push(...root.querySelectorAll(".post-caption-wrap"));
  wraps.forEach(wrap=>{
    const caption=wrap.querySelector(".post-caption"),toggle=wrap.querySelector("[data-caption-toggle]");
    if(!caption||!toggle)return;
    const expanded=caption.classList.contains("is-expanded");
    caption.classList.remove("is-collapsed");
    const range=document.createRange();
    range.selectNodeContents(caption);
    const lineTops=[...range.getClientRects()].map(rect=>Math.round(rect.top*2)/2);
    const long=new Set(lineTops).size>3;
    caption.classList.toggle("is-expanded",long&&expanded);
    caption.classList.toggle("is-collapsed",!long||!expanded);
    toggle.hidden=!long;
    toggle.textContent=long&&expanded?"See less ∧":"... See more ∨";
    toggle.setAttribute("aria-expanded",String(long&&expanded));
  });
}
refreshCaptionToggles();
new MutationObserver(records=>{
  records.forEach(record=>record.addedNodes.forEach(node=>{
    if(node.nodeType===1)refreshCaptionToggles(node);
  }));
}).observe(document.documentElement,{childList:true,subtree:true});
function notify(to,type,text,fromName,postPreview=null,metadata={}){const data={to,type,text,from:me.uid,fromName,read:false,createdAt:serverTime()};if(postPreview){data.postPreview=String(postPreview.text||"").slice(0,160);data.hasPhoto=!!postPreview.hasPhoto;}if(metadata.postId)data.postId=metadata.postId;if(metadata.storyId)data.storyId=metadata.storyId;if(metadata.requestId)data.requestId=metadata.requestId;if(metadata.profileUid)data.profileUid=metadata.profileUid;return db.collection("notifications").add(data);}
async function notifyConnections(type,text,metadata={}){if(!me)return;try{const [friends,followers]=await Promise.all([db.collection("users").doc(me.uid).collection("friends").get(),db.collection("users").doc(me.uid).collection("followers").get()]);const targets=[...new Set([...friends.docs,...followers.docs].map(d=>d.id).filter(uid=>uid&&uid!==me.uid))];for(let i=0;i<targets.length;i+=20){await Promise.allSettled(targets.slice(i,i+20).map(uid=>notify(uid,type,text,profile.displayName,null,metadata)));}}catch(err){console.warn("Connection notifications could not all be delivered:",err);}}
function chatId(a,b){return [a,b].sort().join("_");}
function avatar(url,name,gender){return url?'<img class="avatar" src="'+esc(url)+'" alt="">':'<span class="avatar avatar-fallback gender-avatar gender-'+(gender==="male"?"male":gender==="female"?"female":"neutral")+'" role="img" aria-label="Default profile picture">'+(gender==="male"?"👨":gender==="female"?"👩":"👤")+'</span>';}
function lastSeenMillis(value){
  if(!value)return NaN;
  if(typeof value.toMillis==="function")return value.toMillis();
  if(typeof value.toDate==="function")return value.toDate().getTime();
  if(value instanceof Date)return value.getTime();
  if(typeof value==="number")return value;
  return Date.parse(value);
}
function friendPresenceText(p){
  if(!p||p.showOnlineStatus===false)return {text:"Offline",online:false};
  if(isUserOnline(p))return {text:"Active now",online:true};
  const lastSeenMs=lastSeenMillis(p.lastSeen);
  if(!Number.isFinite(lastSeenMs)||lastSeenMs<=0)return {text:"Offline",online:false};
  const elapsed=Math.max(0,Date.now()-lastSeenMs),minutes=Math.floor(elapsed/60000);
  if(minutes<1)return {text:"Active just now",online:false};
  if(minutes<60)return {text:"Active "+minutes+"m ago",online:false};
  const hours=Math.floor(minutes/60);
  if(hours<24)return {text:"Active "+hours+"h ago",online:false};
  if(hours<48)return {text:"Active yesterday",online:false};
  return {text:"Active "+Math.floor(hours/24)+"d ago",online:false};
}
function presenceAvatarMarkup(p,photo){
 const state=friendPresenceText(p);
 return '<span class="friends-messenger-avatar-wrap"><span class="friends-messenger-avatar-clip">'+photo+'</span>'+(state.online?'<i class="friends-messenger-online-dot" aria-label="Active now"></i>':"")+'</span>';
}
function friendListCard(p){
 const state=friendPresenceText(p),photo=avatar(p.photoURL||p.profilePicture||p.avatar,p.displayName||p.username||"User",p.gender),name=p.displayName||p.username||"User";
 return '<article class="friends-messenger-row"><button type="button" class="profile-open friends-messenger-avatar-link" data-profile-uid="'+esc(p.uid)+'" aria-label="View '+esc(name)+' profile">'+presenceAvatarMarkup(p,photo)+'</button><div class="friends-messenger-copy"><button type="button" class="profile-open friends-messenger-name" data-profile-uid="'+esc(p.uid)+'"><b>'+verifiedName(p.uid,name,p.verified)+'</b></button><span class="friends-messenger-status '+(state.online?'is-online':'is-offline')+'">'+esc(state.text)+'</span></div><div class="friends-messenger-actions"><button type="button" class="secondary friend-message-pill" data-uid="'+esc(p.uid)+'">Message</button></div></article>';
}
function chatPresenceAvatar(p){
  const photo=avatar(p.photoURL||p.profilePicture||p.avatar,p.displayName||p.username,p.gender);
  if(!p||p.showOnlineStatus===false)return photo;
  const state=friendPresenceText(p);
  return '<span class="chat-avatar-wrap chat-header-avatar-wrap">'+photo+(state.online?'<i class="chat-active-dot is-online" aria-label="Active now"></i>':"")+'</span>';
}
function personCard(p,action,label,mutualMarkup=""){
  const friendControl=(action==="friends"||action==="sent")?'<span class="friend-status">'+(action==="friends"?"Friends":"Request Sent")+'</span>':'<button class="secondary" data-action="'+action+'" data-uid="'+esc(p.uid)+'">'+label+'</button>';
  const photo=avatar(p.photoURL,p.displayName||p.username,p.gender);
  const photoWithPresence=isUserOnline(p)?'<span class="person-avatar-presence">'+photo+'<i class="chat-active-dot is-online" aria-label="Active now"></i></span>':photo;
  return '<div class="person-row">'+
    '<div class="person-identity">'+
      '<button type="button" class="profile-open person-avatar-link" data-profile-uid="'+esc(p.uid)+'">'+photoWithPresence+'</button>'+
      '<div class="person-info">'+
        '<button type="button" class="profile-open person-name-link" data-profile-uid="'+esc(p.uid)+'">'+
          '<b class="chat-contact-name '+((chatPreviewData[p.uid]&&chatPreviewData[p.uid].unread)?"has-unread":"")+'">'+verifiedName(p.uid,p.displayName||p.username,p.verified)+'</b>'+
        '</button>'+
        '<small>@'+esc(p.username||"")+'</small>'+mutualMarkup+
      '</div>'+
    '</div>'+
    '<div class="person-actions">'+friendControl+(action==="chat"?"":'<button class="secondary" data-follow-uid="'+esc(p.uid)+'">Follow</button>')+'</div>'+
  '</div>';
}
async function personCardWithMutual(p,myFriendIds){
  const [theirFriends,friendSnap,requestSnap]=await Promise.all([
    db.collection("users").doc(p.uid).collection("friends").get(),
    db.collection("users").doc(me.uid).collection("friends").doc(p.uid).get(),
    db.collection("friendRequests").where("from","==",me.uid).where("to","==",p.uid).get()
  ]);
  const mutualIds=theirFriends.docs.map(d=>d.id).filter(uid=>myFriendIds.has(uid)&&uid!==me.uid&&uid!==p.uid);
  const mutualProfiles=await Promise.all(mutualIds.map(async uid=>{const s=await db.collection("users").doc(uid).get();return s.exists?{...s.data(),uid}:null;}));
  const people=mutualProfiles.filter(Boolean);
  const mutualMarkup=people.length
    ? '<div class="mutual-friends"><button type="button" class="mutual-friends-toggle" data-mutual-toggle="'+esc(p.uid)+'"><span class="mutual-avatar-stack">'+people.slice(0,3).map(x=>avatar(x.photoURL,x.displayName||x.username,x.gender)).join("")+'</span><span>'+people.length+' mutual '+(people.length===1?'friend':'friends')+'</span></button><div class="mutual-friends-list hidden" data-mutual-list="'+esc(p.uid)+'">'+people.map(x=>'<button type="button" class="mutual-friend-person profile-open" data-profile-uid="'+esc(x.uid)+'">'+avatar(x.photoURL,x.displayName||x.username,x.gender)+'<span>'+esc(x.displayName||x.username||"User")+'</span></button>').join("")+'</div></div>'
    : '<small class="no-mutual-friends">No mutual friends</small>';
  const hasPending=requestSnap.docs.some(d=>d.data().status==="pending");
  const action=friendSnap.exists?"friends":(hasPending?"sent":"request");
  const label=action==="friends"?"Friends":(action==="sent"?"Request Sent":"+ Add Friend");
  return personCard(p,action,label,mutualMarkup);
}
document.addEventListener("click",e=>{
  const toggle=e.target.closest("[data-mutual-toggle]");
  if(!toggle)return;
  const uid=toggle.dataset.mutualToggle;
  const list=[...document.querySelectorAll("[data-mutual-list]")].find(el=>el.dataset.mutualList===uid);
  if(list)list.classList.toggle("hidden");
});
let previousProfilePage=null;
async function openPublicProfile(uid){
  try{
    const snap=await db.collection("users").doc(uid).get();

    if(!snap.exists){
      connectToast("This profile is no longer available.");
      return;
    }

    const p=snap.data();
    const postsSnap=await db.collection("posts").where("uid","==",uid).limit(20).get();
    const [followersSnap,followingSnap,myFollowSnap]=await Promise.all([db.collection("users").doc(uid).collection("followers").get(),db.collection("users").doc(uid).collection("following").get(),db.collection("users").doc(me.uid).collection("following").doc(uid).get()]);

    $("#publicProfileContent").innerHTML=`
      <div class="profile-preview-card">
        <div class="public-cover-photo">${p.coverPhotoURL?'<img src="'+esc(p.coverPhotoURL)+'" alt="Cover photo">':'<div class="public-cover-placeholder"></div>'}</div>
        ${p.showOnlineStatus===false?avatar(p.photoURL,p.displayName||p.username,p.gender):'<span class="public-avatar-presence">'+avatar(p.photoURL,p.displayName||p.username,p.gender)+'<i class="chat-active-dot '+(isUserOnline({...p,uid})?'is-online':'is-offline')+'"></i></span>'}
        <h2>${verifiedName(uid,p.displayName||p.username||"User",p.verified)}</h2>
        <p>@${esc(p.username||"")}</p>
        ${p.country&&p.showCountryPublicly!==false?'<p class="profile-country">📍 '+esc(p.country)+'</p>':""}
        ${(p.location||p.city)&&p.showLocationPublicly!==false?'<p class="profile-location">📍 '+esc(p.location||p.city)+'</p>':""}
        <p>${esc(p.bio||"No bio yet.")}</p>
        ${p.showAgePublicly&&Number.isInteger(p.age)?'<p>Age: '+p.age+'</p>':""}
        <div class="follow-stats"><span><b id="publicFollowersCount">${followersSnap.size}</b> Followers</span><span><b>${followingSnap.size}</b> Following</span></div>
        ${uid!==me.uid?'<button type="button" class="primary" data-follow-uid="'+esc(uid)+'">'+(myFollowSnap.exists?'Following':'Follow')+'</button>':''}
      </div>
      <h3>Posts</h3>
      <div id="publicProfilePosts">
        ${postsSnap.docs.map(d=>{
          const post=d.data();
          return '<div class="card">'+captionMarkup(post.text||"")+
            (post.imageData?'<img class="post-image" src="data:image/jpeg;base64,'+post.imageData+'" alt="Post photo">':'')+
          '</div>';
        }).join("")||'<p class="muted">No posts yet.</p>'}
      </div>
    `;

    previousProfilePage=document.querySelector(".page:not(.hidden)");
document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
show($("#viewProfilePage"),true);

  }catch(err){
    connectToast("Could not load profile: "+err.message);
  }
}

$("#backFromProfile").onclick=()=>{
  show($("#viewProfilePage"),false);
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));

  if(previousProfilePage){
    previousProfilePage.classList.remove("hidden");
  }
};
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-profile-uid]");
  if(!b)return;
  e.preventDefault();
  openPublicProfile(b.dataset.profileUid);
},true);
let channelsReturnPage="feed";
const pageIdByKey={
  feed:"feedPage",home:"feedPage",create:"feedPage",
  search:"searchPage",find:"searchPage",
  friends:"friendsPage",
  chats:"chatsPage",message:"chatsPage",
  channels:"channelsPage",
  premium:"premiumComingSoonPage",
  notifications:"notificationsPage",
  reports:"reportsPage",
  support:"supportPage",
  admin:"adminPage",
  profile:"profilePage"
};
function closeMobileMoreMenu(){
  const menu=$("#mobileMoreMenu"),button=document.querySelector('.mobile-bottom-nav [data-page="more"]');
  if(menu)menu.classList.add("hidden");
  if(button)button.setAttribute("aria-expanded","false");
}
function toggleMobileMoreMenu(){
  const menu=$("#mobileMoreMenu"),button=document.querySelector('.mobile-bottom-nav [data-page="more"]');
  if(!menu)return;
  if(!me||!document.body.classList.contains("authenticated")){closeMobileMoreMenu();return;}
  const open=menu.classList.toggle("hidden")===false;
  if(button)button.setAttribute("aria-expanded",String(open));
}
function showPageDiagnostic(pageId,error,label){
  const messages={
    searchPage:"findPageError",
    friendsPage:"friendsPageError",
    chatsPage:"messagePageError"
  };
  const targetId=messages[pageId];
  const target=targetId?document.getElementById(targetId):null;
  const detail=String(error&&error.message?error.message:error||"Unknown error");
  const prefix=label?label+": ":"";
  const message=prefix+detail;
  if(target){
    target.textContent="Page diagnostic — "+message;
    target.classList.remove("hidden");
  }
  const contentTarget=pageId==="searchPage"?document.getElementById("friendSuggestions"):pageId==="friendsPage"?document.getElementById("friendsList"):document.getElementById("chatContacts");
  if(contentTarget&&!contentTarget.innerHTML.trim()){
    contentTarget.innerHTML='<p class="muted">'+esc("Could not load this section: "+message)+'</p>';
  }
}
function activeDiagnosticPage(){
  const page=document.querySelector(".page:not(.hidden)");
  return page&&["searchPage","friendsPage","chatsPage"].includes(page.id)?page.id:null;
}
window.addEventListener("unhandledrejection",event=>{
  const pageId=activeDiagnosticPage();
  if(!pageId)return;
  showPageDiagnostic(pageId,event.reason,"Async operation failed");
});
window.addEventListener("error",event=>{
  const pageId=activeDiagnosticPage();
  if(!pageId)return;
  showPageDiagnostic(pageId,event.message||"JavaScript error","Page script failed");
});
function setPage(page){
  const pageKey=String(page||"feed").toLowerCase();
  const targetId=pageIdByKey[pageKey];
  if(!targetId){console.warn("Unknown Connect Social page:",page);return;}
  if(pageKey!=="chats"&&pageKey!=="message"&&typeof closeMessageActions==="function")closeMessageActions();
  const lockedPage=pageKey==="channels"||pageKey==="premium";
  const visible=document.querySelector(".page:not(.hidden)");
  if(lockedPage&&visible&&visible.id!=="channelsPage"&&visible.id!=="premiumComingSoonPage"){
    channelsReturnPage=(visible.id||"feedPage").replace(/Page$/,"")||"feed";
  }
  document.querySelectorAll(".page").forEach(section=>section.classList.add("hidden"));
  const target=document.getElementById(targetId);
  if(target)target.classList.remove("hidden");
  const activeKey=pageKey==="find"?"search":pageKey==="message"?"chats":pageKey==="create"?"create":pageKey;
  document.querySelectorAll(".nav[data-page],.mobile-bottom-nav [data-page]").forEach(button=>{
    button.classList.toggle("active",button.dataset.page===activeKey);
  });
  if(pageKey==="create"){
    const composer=document.querySelector("#feedPage .composer");
    if(composer)requestAnimationFrame(()=>{composer.scrollIntoView({behavior:"smooth",block:"center"});const input=document.getElementById("postText");if(input)input.focus({preventScroll:true});});
  }
  document.body.classList.toggle("channels-coming-soon-open",lockedPage);
  closeMobileMoreMenu();
  if(pageKey==="search"||pageKey==="find")loadFindFriends();
  else if(pageKey==="friends")loadFriends();
  else if(pageKey==="chats"||pageKey==="message")loadChats();
}
function closeChannelsComingSoon(){
  const target=channelsReturnPage&&channelsReturnPage!=="channels"&&channelsReturnPage!=="premiumComingSoon"?channelsReturnPage:"feed";
  setPage(target);
}
document.addEventListener("click",e=>{
  if(e.target.closest("#channelsComingSoonBack,#channelsComingSoonHome,#premiumComingSoonBack,#premiumComingSoonHome")){
    e.preventDefault();
    closeChannelsComingSoon();
    return;
  }
  const navButton=e.target.closest("button[data-page]");
  if(navButton){
    e.preventDefault();
    if(navButton.dataset.page==="more"){toggleMobileMoreMenu();return;}
    setPage(navButton.dataset.page);
    return;
  }
  const menu=$("#mobileMoreMenu");
  if(menu&&!menu.classList.contains("hidden")&&!e.target.closest("#mobileMoreMenu")){
    closeMobileMoreMenu();
  }
});
$("#mobileLogoutBtn").onclick=()=>$("#logoutBtn").click();
$("#headerProfile").onclick=()=>setPage("profile");
function resetPhoneFlow(){phoneConfirmation=null;$("#smsCode").value="";show($("#smsCodeField"),false);$("#authSubmit").textContent=mode==="login"?"Send verification code":"Send verification code";if(recaptchaVerifier){try{recaptchaVerifier.clear();}catch(e){}recaptchaVerifier=null;}$("#recaptcha-container").innerHTML="";}
function resetEmailCodeFlow(){emailCodeSent=false;emailCodeVerified=false;dobCompleted=false;phoneSignupVerified=false;pendingPhoneUser=null;pendingBirth=null;emailCodeAddress="";$("#emailCode").value="";show($("#emailCodeField"),false);show($("#emailCodeVerify"),false);$("#firstName").value="";$("#lastName").value="";document.querySelectorAll('input[name="signupGenderChoice"]').forEach(r=>r.checked=false);$("#signupGender").value="";$("#signupBirthDay").value="";$("#signupBirthMonth").value="";$("#signupBirthYear").value="";$("#signupCountry").value="";$("#signupCity").value="";$("#password").value="";}
 function isPhoneValue(value){return value.trim().length>0&&!value.includes("@");}
 function updateAuthForm(){const phone=isPhoneValue($("#email").value),signup=mode==="signup";const switchLoginText=$("#authSwitchLoginText"),switchSignupText=$("#authSwitchSignupText"),switchSignup=$("#authSwitchSignup"),switchLogin=$("#authSwitchLogin");if(switchLoginText)switchLoginText.classList.toggle("hidden",signup);if(switchSignupText)switchSignupText.classList.toggle("hidden",!signup);if(switchSignup)switchSignup.classList.toggle("hidden",signup);if(switchLogin)switchLogin.classList.toggle("hidden",!signup);$("#emailField").firstChild.textContent="Email";$("#email").type="text";$("#email").placeholder="Enter your email";$("#email").autocomplete="username";$("#passwordField").firstChild.textContent=signup?"New password":"Password";const brand=$("#authBrand"),heading=$("#authHeading");if(brand)brand.classList.toggle("hidden",signup);if(heading)heading.textContent=signup?"Join Connect Social":"Welcome to Connect Social";$("#password").placeholder=signup?"At least 6 characters":"Enter your password";$("#password").autocomplete=signup?"new-password":"current-password";show($("#authForm"),true);show($("#usernameField"),false);show($("#signupPersonalFields"),signup);show($("#passwordField"),!phone);show($("#forgotPasswordBtn"),!phone&&!signup);show($("#emailCodeField"),signup&&!phone&&emailCodeSent&&!emailCodeVerified);show($("#emailCodeVerify"),signup&&!phone&&emailCodeSent&&!emailCodeVerified);setRequired("#email",true);setRequired("#password",!phone);setRequired("#firstName",signup);setRequired("#lastName",signup);setRequired("#signupGender",false);setRequired("#signupBirthDay",signup);setRequired("#signupBirthMonth",signup);setRequired("#signupBirthYear",signup);setRequired("#signupCountry",signup);setRequired("#signupCity",signup);$("#authSubmit").textContent=phone?"Send verification code":(signup?(emailCodeVerified?"Create account":"Send verification code"):"Login");}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;resetEmailCodeFlow();document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));note("#authMessage","");updateAuthForm();});

$("#forgotPasswordBtn").onclick=async()=>{
 const email=$("#email").value.trim();
 if(!email||!email.includes("@")){
  note("#authMessage","Enter the email address linked to your account first.");
  $("#email").focus();
  return;
 }
 const btn=$("#forgotPasswordBtn");
 btn.disabled=true;
 note("#authMessage","Sending password reset email…");
 try{
  await auth.sendPasswordResetEmail(email);
  note("#authMessage","Password reset email sent. Check your inbox and spam folder, then follow the link to create a new password.");
 }catch(err){
  const messages={
   "auth/invalid-email":"Please enter a valid email address.",
   "auth/user-not-found":"No account was found with that email address.",
   "auth/too-many-requests":"Too many requests. Please wait a little and try again."
  };
  note("#authMessage",messages[err.code]||"Could not send the reset email. Please try again.");
 }finally{
  btn.disabled=false;
 }
};

document.querySelectorAll('input[name="signupGenderChoice"]').forEach(r=>r.addEventListener("change",()=>{$("#signupGender").value=r.value;}));

const signupCountry=$("#signupCountry"),countryTrigger=$("#signupCountryTrigger"),countryPanel=$("#signupCountryPanel"),countryList=$("#signupCountryList"),countryValue=$("#signupCountryValue"),countrySearch=$("#signupCountrySearch"),countryEmpty=$("#signupCountryEmpty");
if(signupCountry&&countryTrigger&&countryPanel&&countryList&&countryValue&&countrySearch){
 const countryOptions=[...signupCountry.options].filter(option=>option.value);
 countryOptions.forEach(option=>{
  const item=document.createElement("button");item.type="button";item.className="country-picker-option";item.setAttribute("role","option");item.textContent=option.textContent;item.dataset.value=option.value;
  item.addEventListener("click",()=>{
   signupCountry.value=option.value;
   signupCountry.dispatchEvent(new Event("change",{bubbles:true}));
   countryPanel.classList.add("hidden");countryTrigger.setAttribute("aria-expanded","false");countrySearch.value="";filterCountryOptions();countryTrigger.focus();
  });
  countryList.appendChild(item);
 });
 const syncCountryPicker=()=>{countryValue.textContent=signupCountry.selectedOptions[0]?.textContent||"Select your country";countryList.querySelectorAll(".country-picker-option").forEach(item=>item.setAttribute("aria-selected",String(item.dataset.value===signupCountry.value)));};
 function filterCountryOptions(){
  const query=countrySearch.value.trim().toLocaleLowerCase();let shown=0;
  countryList.querySelectorAll(".country-picker-option").forEach(item=>{const match=item.textContent.toLocaleLowerCase().includes(query);item.hidden=!match;if(match)shown++;});
  countryEmpty.classList.toggle("hidden",shown!==0);
 }
 signupCountry.addEventListener("change",syncCountryPicker);
 countryTrigger.addEventListener("click",()=>{
  const opening=countryPanel.classList.contains("hidden");
  countryPanel.classList.toggle("hidden",!opening);countryTrigger.setAttribute("aria-expanded",String(opening));
  if(opening){countrySearch.value="";filterCountryOptions();requestAnimationFrame(()=>countrySearch.focus());}
 });
 countrySearch.addEventListener("input",filterCountryOptions);
 countrySearch.addEventListener("keydown",event=>{
  if(event.key==="Escape"){countryPanel.classList.add("hidden");countryTrigger.setAttribute("aria-expanded","false");countryTrigger.focus();}
  if(event.key==="Enter"){event.preventDefault();const first=countryList.querySelector(".country-picker-option:not([hidden])");if(first)first.click();}
 });
 document.addEventListener("click",event=>{if(!event.target.closest(".country-picker")){countryPanel.classList.add("hidden");countryTrigger.setAttribute("aria-expanded","false");}});
 countryTrigger.addEventListener("keydown",event=>{if(event.key==="Escape"){countryPanel.classList.add("hidden");countryTrigger.setAttribute("aria-expanded","false");}});
 syncCountryPicker();filterCountryOptions();
}


$("#email").addEventListener("input",()=>{const value=$("#email").value.trim(),phone=isPhoneValue(value);show($("#passwordField"),!phone);setRequired("#password",!phone);if(!phone&&phoneConfirmation)resetPhoneFlow();show($("#forgotPasswordBtn"),!phone&&mode==="login");show($("#emailCodeField"),!phone&&mode==="signup"&&emailCodeSent&&!emailCodeVerified);show($("#emailCodeVerify"),!phone&&mode==="signup"&&emailCodeSent&&!emailCodeVerified);$("#authSubmit").textContent=phone?"Send verification code":(mode==="signup"?(emailCodeVerified?"Create account":"Send verification code"):"Login");if(phone&&emailCodeSent){resetEmailCodeFlow();updateAuthForm();}else if(emailCodeSent&&value.toLowerCase()!==emailCodeAddress){resetEmailCodeFlow();updateAuthForm();note("#authMessage","Email changed. Request a new verification code.");}});
const VERIFICATION_API="https://connect-social-verification.williamsjenifermary.workers.dev";
$("#emailCodeVerify").onclick=async()=>{const email=$("#email").value.trim().toLowerCase(),code=$("#emailCode").value.trim();if(!/^\d{6}$/.test(code)){note("#authMessage","Enter the 6-digit code.");return;}note("#authMessage","Checking your code…");try{const res=await fetch(VERIFICATION_API+"/verify-code",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,code})});const data=await res.json();if(!res.ok||!data.verified)throw new Error(data.error||"Code verification failed.");emailCodeVerified=true;updateAuthForm();note("#authMessage","Email verified. Tap Create account to finish.");}catch(err){note("#authMessage",err.message||"Could not verify the code. Try again.");}};
function makeRecaptcha(){if(!recaptchaVerifier){recaptchaVerifier=new firebase.auth.RecaptchaVerifier("recaptcha-container",{size:"normal",callback:()=>{note("#authMessage","Verification complete. Tap Send verification code again if needed.");}, "expired-callback":()=>note("#authMessage","Security check expired. Please try again.")});}return recaptchaVerifier;}
async function saveNewUserProfile(user,username){
const first=$("#firstName").value.trim(),last=$("#lastName").value.trim();const displayName=(first+" "+last).trim();const name=cleanName(first+"."+last)||"member"+String(user.uid).slice(0,6);
const gender=$("#signupGender").value,day=pendingBirth?.day,month=pendingBirth?.month,year=pendingBirth?.year,showAgePublicly=false;
if(!["male","female","unspecified"].includes(gender))throw new Error("Please select a gender option.");
if(!day||!month||!year)throw new Error("Please enter your date of birth (day, month and year).");
const birth=new Date(year,month-1,day);
if(birth.getFullYear()!==year||birth.getMonth()!==month-1||birth.getDate()!==day)throw new Error("Please enter a valid date of birth.");
const today=new Date();let age=today.getFullYear()-year;if(today.getMonth()<month-1||(today.getMonth()===month-1&&today.getDate()<day))age--;
if(age<13||age>120)throw new Error("You must be at least 13 years old to create an account.");
const birthDate=year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
const ref=db.collection("users").doc(user.uid);
await ref.set({uid:user.uid,username:name,usernameLower:name,displayName:displayName||name,firstName:first,lastName:last,country:$("#signupCountry").value.trim(),city:$("#signupCity").value.trim(),location:[$("#signupCity").value.trim(),$("#signupCountry").value.trim()].filter(Boolean).join(", "),bio:"",photoURL:"",gender,showAgePublicly,age:showAgePublicly?age:firebase.firestore.FieldValue.delete(),online:true,createdAt:serverTime()},{merge:true});
await ref.collection("private").doc("details").set({age,birthDate,birthDay:day,birthMonth:month,birthYear:year},{merge:true});
await user.updateProfile({displayName:displayName||name});
}
$("#authForm").onsubmit=async e=>{e.preventDefault();if(!navigator.onLine){connectToast("You are offline — turn on internet to login");return;}note("#authMessage","Please wait…");try{
  const enteredValue=$("#email").value.trim();
  const phone=isPhoneValue(enteredValue);
  if(!enteredValue){note("#authMessage","Enter your email address or phone number.");return;}
  if(!phone){
   const emailValue=enteredValue.toLowerCase();
   if(!emailValue.includes("@")){note("#authMessage","Enter a valid email address or a phone number with country code.");return;}
  if(mode==="signup"){
   const first=$("#firstName").value.trim(),last=$("#lastName").value.trim(),gender=$("#signupGender").value;
   if(!first||!last){note("#authMessage","Enter your first name and last name.");return;}
   if(!gender){note("#authMessage","Choose a gender option.");return;}
   const day=Number($("#signupBirthDay").value),month=Number($("#signupBirthMonth").value),year=Number($("#signupBirthYear").value);
   if(!day||!month||!year){note("#authMessage","Select your birthday: day, month and year.");return;}
   const birth=new Date(year,month-1,day);if(birth.getFullYear()!==year||birth.getMonth()!==month-1||birth.getDate()!==day)throw new Error("Please select a valid date of birth.");
   let age=new Date().getFullYear()-year;const today=new Date();if(today.getMonth()<month-1||(today.getMonth()===month-1&&today.getDate()<day))age--;
   if(age<13||age>120)throw new Error("You must meet the minimum age requirement to create an account.");
   pendingBirth={day,month,year,age};
   if(!emailCodeSent){
    note("#authMessage","Sending your 6-digit code…");
    const res=await fetch(VERIFICATION_API+"/send-code",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:emailValue})});
    const data=await res.json();if(!res.ok||!data.success)throw new Error(data.error||"Could not send the verification code.");
    emailCodeSent=true;emailCodeAddress=emailValue;updateAuthForm();note("#authMessage","A 6-digit code has been sent. Enter it below and verify your email.");return;
   }
   if(!emailCodeVerified){note("#authMessage","Verify your email code before creating your account.");return;}
   const cred=await auth.createUserWithEmailAndPassword(emailValue,$("#password").value);
   await saveNewUserProfile(cred.user,cleanName(first+"."+last));
   emailCodeVerified=false;emailCodeSent=false;dobCompleted=false;pendingBirth=null;emailCodeAddress="";
   note("#authMessage","Your account has been created. Welcome to Connect Social!");
  }else{
   const password=$("#password").value;
   const loginEmail=emailValue.includes("@")?emailValue:emailFor(emailValue);
   await auth.signInWithEmailAndPassword(loginEmail,password);
  }
 }else{
   const phone=enteredValue.replace(/[\s()-]/g,"");if(!/^\+[1-9]\d{7,14}$/.test(phone)){note("#authMessage","Enter your phone number with country code, e.g. +2348012345678.");return;}
  if(!phoneConfirmation){if(mode==="signup"){pendingSignupUsername=cleanName($("#firstName").value+"."+$("#lastName").value);}const verifier=makeRecaptcha();phoneConfirmation=await auth.signInWithPhoneNumber(phone,verifier);show($("#smsCodeField"),true);$("#authSubmit").textContent="Verify code";note("#authMessage","We sent an SMS code. Enter it below.");}
  else{const result=await phoneConfirmation.confirm($("#smsCode").value.trim());if(mode==="signup"){const day=Number($("#signupBirthDay").value),month=Number($("#signupBirthMonth").value),year=Number($("#signupBirthYear").value);pendingBirth={day,month,year};await saveNewUserProfile(result.user,pendingSignupUsername);pendingSignupUsername="";note("#authMessage","Phone number verified. Your account is ready.");}else{note("#authMessage","Phone number verified. You are signed in.");}}
 }
}catch(err){if(isOfflineError(err)){note("#authMessage","Connection unavailable. Please try again when you are online.");connectToast("You are offline. Please check your connection and try again.",{retry:()=>$("#authForm").requestSubmit(),error:err});return;}note("#authMessage",({"auth/email-already-in-use":"That email is already registered.","auth/invalid-email":"Enter a valid email address.","auth/invalid-credential":"Email/username or password is incorrect.","auth/user-not-found":"Account not found.","auth/weak-password":"Use a password with at least 6 characters.","auth/operation-not-allowed":"Enable this sign-in method in Firebase Authentication.","auth/invalid-phone-number":"Check the phone number and include its country code.","auth/too-many-requests":"Too many attempts. Please wait and try again.","auth/captcha-check-failed":"Security check failed. Refresh the page and try again."})[err.code]||err.message);if(isPhoneValue($("#email").value)&&recaptchaVerifier){try{recaptchaVerifier.clear();}catch(e){}recaptchaVerifier=null;}}
};
// Populate the date-of-birth selectors used during signup.
const birthDay=$("#signupBirthDay"),birthMonth=$("#signupBirthMonth"),birthYear=$("#signupBirthYear");
for(let d=1;d<=31;d++)birthDay.add(new Option(String(d),String(d)));
["January","February","March","April","May","June","July","August","September","October","November","December"].forEach((name,i)=>birthMonth.add(new Option(name,String(i+1))));
for(let y=new Date().getFullYear();y>=1900;y--)birthYear.add(new Option(String(y),String(y)));
updateAuthForm();
$("#passwordVisibilityBtn")?.addEventListener("click",()=>{const field=$("#password"),button=$("#passwordVisibilityBtn"),showing=field.type==="password";field.type=showing?"text":"password";button.setAttribute("aria-label",showing?"Hide password":"Show password");button.setAttribute("aria-pressed",showing?"true":"false");button.innerHTML=showing?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"></path><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.8M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.9-.5"></path></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';});
$("#logoutBtn").onclick=async()=>{try{await presence(false);}catch(err){console.warn("Could not mark account offline before logout:",err);}await auth.signOut();};
document.querySelectorAll(".nav[data-page]").forEach(b=>b.onclick=()=>setPage(b.dataset.page));
function applyTheme(isDark){document.body.classList.toggle("dark",isDark);localStorage.setItem("connectDark",isDark?"1":"0");const button=$("#themeBtn");if(button){button.textContent=isDark?"☀️ Light":"🌙 Dark";button.setAttribute("aria-label",isDark?"Switch to light theme":"Switch to dark theme");}if(window.AndroidConnect){if(typeof window.AndroidConnect.setSplashTheme==="function")window.AndroidConnect.setSplashTheme(isDark);if(typeof window.AndroidConnect.setNavigationBarTheme==="function")window.AndroidConnect.setNavigationBarTheme(getComputedStyle(document.body).getPropertyValue("--bg").trim()||(isDark?"#0b1220":"#f0f2f5"),!isDark);}}
$("#themeBtn").onclick=()=>applyTheme(!document.body.classList.contains("dark"));
const savedAndroidTheme=window.AndroidConnect&&typeof window.AndroidConnect.getSavedTheme==="function"?window.AndroidConnect.getSavedTheme():null;const savedWebTheme=localStorage.getItem("connectDark");applyTheme(savedWebTheme==="1"?true:savedWebTheme==="0"?false:savedAndroidTheme==="dark");
async function loadProfile(){const ref=db.collection("users").doc(me.uid);const snap=await ref.get();const fallback=cleanName(pendingSignupUsername)||cleanName((me.email||"").split("@")[0])||cleanName((me.phoneNumber||"").replace(/\D/g,"").slice(-8))||"member"+String(me.uid).slice(0,6);profile=snap.exists?snap.data():{uid:me.uid,username:fallback,displayName:me.displayName||fallback,bio:"",photoURL:""};try{await ref.set({uid:me.uid,username:profile.username||fallback,usernameLower:(profile.username||fallback).toLowerCase(),displayName:profile.displayName||me.displayName||fallback,online:true,lastSeen:serverTime()},{merge:true});}catch(syncError){console.warn("Profile loaded; startup profile sync was blocked:",syncError);}try{localStorage.setItem("connectProfileCache:"+me.uid,JSON.stringify(profile));}catch(e){}renderProfile();}
function composerAvatarMarkup(){const name=profile?.displayName||profile?.username||"User",photo=profile?.photoURL||profile?.profilePicture||profile?.avatar||"";return photo?'<img class="composer-avatar-photo" src="'+esc(photo)+'" alt="">':'<span class="composer-avatar-fallback">'+esc(initials(name))+'</span>';}
function updateComposerAvatars(){document.querySelectorAll("[data-open-own-profile]").forEach(button=>{button.innerHTML=composerAvatarMarkup();const photo=button.querySelector("img");if(photo)photo.onerror=()=>{button.innerHTML='<span class="composer-avatar-fallback">'+esc(initials(profile?.displayName||profile?.username||"User"))+'</span>';};});}
function renderProfile(){const name=profile.displayName||profile.username;const currentUser=$("#currentUser");if(currentUser)currentUser.innerHTML=verifiedName(me.uid,name,profile.verified);const headerAvatar=$("#headerProfileAvatar");if(headerAvatar){const fallbackAvatar=profile.gender==="male"?"👨":profile.gender==="female"?"👩":"👤";headerAvatar.innerHTML=profile.photoURL?'<img src="'+esc(profile.photoURL)+'" alt="My profile">':fallbackAvatar;const headerPhoto=headerAvatar.querySelector("img");if(headerPhoto)headerPhoto.onerror=()=>{headerAvatar.textContent=fallbackAvatar;};}const profileName=$("#profileName");if(profileName)profileName.innerHTML=verifiedName(me.uid,name,profile.verified);const profileBio=$("#profileBio");if(profileBio)profileBio.textContent=profile.bio||"No bio yet.";$("#profileAvatar").innerHTML=profile.photoURL?'<img src="'+esc(profile.photoURL)+'" alt="Profile picture">':avatar("",name,profile.gender);const ownName=$("#myProfileName"),ownUsername=$("#myProfileUsername"),ownBio=$("#myProfileBio"),ownAvatar=$("#myProfileAvatar"),ownCover=$("#myProfileCover");if(ownName)ownName.innerHTML=verifiedName(me.uid,name,profile.verified);if(ownUsername)ownUsername.textContent="@"+(profile.username||"");const ownCountry=$("#myProfileCountry");if(ownCountry)ownCountry.textContent=profile.country?"📍 "+profile.country:"";let ownLocation=$("#myProfileLocation");if(!ownLocation&&ownCountry){ownLocation=document.createElement("p");ownLocation.id="myProfileLocation";ownCountry.insertAdjacentElement("afterend",ownLocation);}if(ownLocation){const city=profile.location||profile.city||"";ownLocation.innerHTML=city?("📍 "+esc(city)+(profile.showLocationPublicly===false?' <span class="private-location-badge">Only you</span>':"")):"";ownLocation.classList.toggle("hidden",!city);}if(ownBio)ownBio.textContent=profile.bio||"No bio yet.";if(ownAvatar)ownAvatar.innerHTML=profile.photoURL?'<img src="'+esc(profile.photoURL)+'" alt="Profile picture">':(profile.gender==="male"?"👨":profile.gender==="female"?"👩":"👤");if(ownCover)ownCover.innerHTML=profile.coverPhotoURL?'<img src="'+esc(profile.coverPhotoURL)+'" alt="Cover photo">':"";$("#displayName").value=profile.displayName||"";$("#bioInput").value=profile.bio||"";updateComposerAvatars();}
$("#myProfileEdit").onclick=()=>{const settings=document.querySelector("#profileSettingsArea");if(settings){settings.classList.remove("hidden");document.body.classList.add("profile-settings-open");}const tab=document.querySelector('[data-profile-tab="edit"]');if(tab)tab.click();window.scrollTo(0,0);};
$("#closeProfileSettings").onclick=()=>{const settings=document.querySelector("#profileSettingsArea");if(settings)settings.classList.add("hidden");document.body.classList.remove("profile-settings-open");window.scrollTo(0,0);};$("#myProfileShare").onclick=async()=>{const shareData={title:(profile.displayName||profile.username)+" on Connect Social",text:"Connect with "+(profile.displayName||profile.username)+" on Connect Social.",url:window.location.href};try{if(navigator.share)await navigator.share(shareData);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareData.url);connectToast("Connect Social link copied.");}else connectToast("Sharing is not supported in this browser.");}catch(err){if(err.name!=="AbortError")connectToast("Could not share this profile.");}};
// Profile settings save is handled by profile-settings.js.
function compressPostImage(file){return new Promise((resolve,reject)=>{if(!file.type.startsWith("image/"))return reject(new Error("Choose an image file."));if(file.size>10*1024*1024)return reject(new Error("Choose a photo smaller than 10 MB."));const reader=new FileReader();reader.onerror=()=>reject(new Error("Could not read that photo."));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error("That photo could not be opened."));img.onload=()=>{const scale=Math.min(1,1000/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);let quality=.72,data=canvas.toDataURL("image/jpeg",quality).split(",")[1];while(data.length>500000&&quality>.4){quality-=.08;data=canvas.toDataURL("image/jpeg",quality).split(",")[1];}if(data.length>500000)return reject(new Error("This photo is too large after compression. Try another photo."));resolve(data);};img.src=reader.result;};reader.readAsDataURL(file);});}$("#storyImage").onchange=async()=>{const file=$("#storyImage").files[0];if(!file)return;try{const imageData=await compressPostImage(file),imageUrl="data:image/jpeg;base64,"+imageData;const storyRef=await db.collection("stories").add({uid:me.uid,userId:me.uid,username:profile.username||"",displayName:profile.displayName||profile.username||"Member",photoURL:profile.photoURL||profile.profilePicture||profile.avatar||"",imageUrl,imageData,viewedBy:[],viewCount:0,createdAt:serverTime(),expiresAt:firebase.firestore.Timestamp.fromMillis(Date.now()+86400000)});await notifyConnections("new_story",(profile.displayName||profile.username||"A friend")+" shared a new story.",{storyId:storyRef.id});$("#storyImage").value="";}catch(err){connectToast("Story upload failed: "+err.message);$("#storyImage").value="";}};
async function selectPostPhoto(input){const file=input.files&&input.files[0];if(!file)return;try{selectedPostImage=await compressPostImage(file);$("#postPreviewImg").src="data:image/jpeg;base64,"+selectedPostImage;show($("#postImagePreview"),true);}catch(err){selectedPostImage="";$("#postImage").value="";$("#postCamera").value="";connectToast(err.message);}}$("#postImage").onchange=()=>selectPostPhoto($("#postImage"));$("#postCamera").onchange=()=>selectPostPhoto($("#postCamera"));
$("#removePostImage").onclick=()=>{selectedPostImage="";$("#postImage").value="";$("#postCamera").value="";$("#postPreviewImg").removeAttribute("src");show($("#postImagePreview"),false);};
$("#postForm").onsubmit=async e=>{e.preventDefault();const text=$("#postText").value.trim();if(!text&&!selectedPostImage){connectToast("Write something or add a photo before posting.");return;}try{const postRef=await db.collection("posts").add({uid:me.uid,username:profile.username,displayName:profile.displayName,photoURL:profile.photoURL||"",gender:profile.gender||"unspecified",text,imageData:selectedPostImage,createdAt:serverTime(),likeCount:0});await notifyConnections("new_post",profile.displayName+" shared a new post.",{postId:postRef.id});$("#postForm").reset();selectedPostImage="";$("#postCamera").value="";$("#postPreviewImg").removeAttribute("src");show($("#postImagePreview"),false);}catch(err){connectToast("Post failed: "+err.message);}};
function watchPosts(){
  if(stopPosts)stopPosts();
  commentStops.forEach(f=>f());
  commentStops=[];

  stopPosts=db.collection("posts")
    .orderBy("createdAt","desc")
    .limit(20)
    .onSnapshot(async s=>{
      const postUsers={};
      await Promise.all(s.docs.map(async d=>{const uid=d.data().uid;if(!uid)return;try{const us=await db.collection("users").doc(uid).get();if(us.exists)postUsers[uid]=us.data();}catch(_){}}));
      $("#posts").innerHTML=s.docs.map(d=>{
        const p=d.data();

        return `<article id="post-${d.id}" class="post card">
          <div class="post-head">${p.uid===me.uid?'<button type="button" class="post-owner-menu" data-post-owner-menu="'+d.id+'" aria-label="Post options">⋯</button>':''}
            <button type="button" class="profile-open" data-profile-uid="${esc(p.uid)}" aria-label="View ${esc(p.displayName||p.username||"user")}'s profile">
              ${avatar(p.photoURL,p.displayName||p.username,p.gender)}
            </button>
            <div>
              <button type="button" class="profile-open" data-profile-uid="${esc(p.uid)}">
                <b>${verifiedName(p.uid,p.displayName||p.username,(postUsers[p.uid]&&(postUsers[p.uid].verified===true||postUsers[p.uid].isVerified===true||postUsers[p.uid].is_verified===true))||p.verified)}</b>
              </button>
              <small>@${esc(p.username||"")}${p.edited?" · Edited":""}</small>
            </div>
          </div>
          ${captionMarkup(p.text)}
          ${p.imageData?'<img class="post-image" src="data:image/jpeg;base64,'+esc(p.imageData)+'" alt="Post photo" loading="lazy">':''}
          <div class="post-actions">
            <button data-action="reaction-picker" data-id="${d.id}">😊 React</button>
            <div class="reaction-picker hidden" id="reaction-picker-${d.id}">
              <button data-action="react" data-reaction="👍" data-id="${d.id}">👍</button>
              <button data-action="react" data-reaction="❤️" data-id="${d.id}">❤️</button>
              <button data-action="react" data-reaction="🤗" data-id="${d.id}">🤗</button>
              <button data-action="react" data-reaction="😂" data-id="${d.id}">😂</button>
              <button data-action="react" data-reaction="😮" data-id="${d.id}">😮</button>
              <button data-action="react" data-reaction="😢" data-id="${d.id}">😢</button>
              <button data-action="react" data-reaction="😡" data-id="${d.id}">😡</button>
            </div>
            <div class="reaction-counts" id="reaction-counts-${d.id}"></div>
            <button data-action="comment" data-id="${d.id}">💬 Comment</button>
          </div>
        </article>`;
      }).join("")||'<p class="muted">No posts yet. Be the first to share something!</p>';

      s.docs.forEach(d=>{
        const stop=d.ref.collection("comments")
          .orderBy("createdAt","asc")
          .limit(20)
          .onSnapshot(async cs=>{
            const box=$("#comments-"+d.id);
            const commentUsers={};
            await Promise.all(cs.docs.map(async c=>{const uid=c.data().uid;if(!uid)return;try{const us=await db.collection("users").doc(uid).get();if(us.exists)commentUsers[uid]=us.data();}catch(_){}}));
            if(box)box.innerHTML=cs.docs.map(c=>{
              const x=c.data(),u=commentUsers[x.uid]||{};
              const verified=u.verified===true||u.isVerified===true||u.is_verified===true||x.verified===true;
              const displayName=x.displayName||x.username||u.displayName||u.username||"Member";

              return '<div class="comment">'+
                '<button type="button" class="profile-open" data-profile-uid="'+esc(x.uid)+'" aria-label="View commenter profile">'+avatar(x.photoURL||u.photoURL||u.profilePicture||u.avatar,displayName,x.gender||u.gender)+'</button>'+
                '<div class="comment-bubble"><button type="button" class="profile-open" data-profile-uid="'+esc(x.uid)+'"><b>'+verifiedName(x.uid,displayName,verified)+'</b></button>'+
                '<div>'+esc(x.text)+'</div></div>'+
                '</div>';
            }).join("");
          });

        commentStops.push(stop);

        const stopReactions=d.ref.collection("reactions")
          .onSnapshot(rs=>{
            const counts={};

            rs.docs.forEach(r=>{
              const emoji=r.data().emoji;
              counts[emoji]=(counts[emoji]||0)+1;
            });

            const box=$("#reaction-counts-"+d.id);

            if(box){
              box.innerHTML=Object.entries(counts).map(([emoji,count])=>
                '<button type="button" data-emoji="'+esc(emoji)+'" aria-label="View '+esc(emoji)+' reactions">'+emoji+' '+count+'</button>'
              ).join("");
            }
          });

        commentStops.push(stopReactions);
      });
    },err=>{console.warn('Feed listener unavailable:',err);if(isOfflineError(err))connectToast('You are offline. Please check your connection and try again.',{retry:()=>watchPosts(),error:err});});

}

let stopMyProfilePosts=null, myProfilePostStops=[];
function watchMyProfilePosts(){
  if(stopMyProfilePosts)stopMyProfilePosts();
  myProfilePostStops.forEach(stop=>stop());
  myProfilePostStops=[];
  const root=$("#myProfilePosts");
  if(!root||!me)return;
  root.innerHTML='<p class="muted">Loading your posts…</p>';
  stopMyProfilePosts=db.collection("posts").where("uid","==",me.uid).onSnapshot(snapshot=>{
    const docs=snapshot.docs.slice().sort((a,b)=>{
      const at=a.data().createdAt?.toMillis?.()||0;
      const bt=b.data().createdAt?.toMillis?.()||0;
      return bt-at;
    });
    root.innerHTML=docs.map(d=>{
      const p=d.data();
      const date=p.createdAt?.toDate?.();
      const dateLabel=date?date.toLocaleString():"";
      return `<article id="post-${d.id}" class="post card">
        <div class="post-head"><button type="button" class="post-owner-menu" data-post-owner-menu="${d.id}" aria-label="Post options">⋯</button>
          <button type="button" class="profile-open" data-profile-uid="${esc(me.uid)}" aria-label="View your profile">${avatar(profile.photoURL,profile.displayName||profile.username,profile.gender)}</button>
          <div><button type="button" class="profile-open" data-profile-uid="${esc(me.uid)}"><b>${verifiedName(me.uid,profile.displayName||profile.username,profile.verified)}</b></button><small>@${esc(profile.username||"")}${dateLabel?" · "+esc(dateLabel):""}${p.edited?" · Edited":""}</small></div>
        </div>
        ${captionMarkup(p.text||"")}
        ${p.imageData?'<img class="post-image" src="data:image/jpeg;base64,'+esc(p.imageData)+'" alt="Post photo" loading="lazy">':''}
        <div class="post-actions">
          <button type="button" data-action="reaction-picker" data-id="${d.id}">😊 React</button>
          <div class="reaction-picker hidden" id="reaction-picker-${d.id}">
            <button type="button" data-action="react" data-reaction="👍" data-id="${d.id}">👍</button>
            <button type="button" data-action="react" data-reaction="❤️" data-id="${d.id}">❤️</button>
            <button type="button" data-action="react" data-reaction="🤗" data-id="${d.id}">🤗</button>
            <button type="button" data-action="react" data-reaction="😂" data-id="${d.id}">😂</button>
            <button type="button" data-action="react" data-reaction="😮" data-id="${d.id}">😮</button>
            <button type="button" data-action="react" data-reaction="😢" data-id="${d.id}">😢</button>
            <button type="button" data-action="react" data-reaction="😡" data-id="${d.id}">😡</button>
          </div>
          <div class="reaction-counts" id="reaction-counts-${d.id}"></div>
          <button type="button" data-action="comment" data-id="${d.id}">💬 Comment</button>
        </div>
      </article>`;
    }).join("")||'<p class="muted">You have not shared any posts yet.</p>';
    myProfilePostStops.forEach(stop=>stop());
    myProfilePostStops=[];
    docs.forEach(d=>{
      const commentsStop=d.ref.collection("comments").orderBy("createdAt","asc").onSnapshot(cs=>{
        const box=$("#myProfilePosts #comments-"+d.id);
        if(!box)return;
        box.innerHTML=cs.docs.map(commentDoc=>{
          const x=commentDoc.data();
          return '<div class="comment">'+
            '<button type="button" class="profile-open" data-profile-uid="'+esc(x.uid)+'" aria-label="View commenter profile">'+avatar(x.photoURL,x.displayName,x.gender)+'</button>'+
            '<div class="comment-bubble"><button type="button" class="profile-open" data-profile-uid="'+esc(x.uid)+'"><b>'+verifiedName(x.uid,x.displayName||x.username||"Member",x.verified===true)+'</b></button><div>'+esc(x.text||"")+'</div></div></div>';
        }).join("")||'<p class="muted">No comments yet.</p>';
      },err=>{const box=$("#myProfilePosts #comments-"+d.id);if(box)box.innerHTML='<p class="muted">Could not load comments: '+esc(err.message)+'</p>';});
      myProfilePostStops.push(commentsStop);
      const reactionsStop=d.ref.collection("reactions").onSnapshot(rs=>{
        const counts={};rs.docs.forEach(r=>{const emoji=r.data().emoji;if(emoji)counts[emoji]=(counts[emoji]||0)+1;});
        const box=$("#myProfilePosts #reaction-counts-"+d.id);
        if(box)box.innerHTML=Object.entries(counts).map(([emoji,count])=>'<button type="button" data-emoji="'+esc(emoji)+'" aria-label="View '+esc(emoji)+' reactions">'+emoji+' '+count+'</button>').join("");
      },err=>console.warn("Profile post reactions unavailable:",err));
      myProfilePostStops.push(reactionsStop);
    });
  },err=>{root.innerHTML='<p class="muted">Could not load your posts: '+esc(err.message)+'</p>';});
}

let stopStories=null

// <!-- v4 story grouping debug -->
let storyGroupsByOwner = new Map();
let storyDocumentsById = new Map();
function normalizeStoryOwner(s){return String(s.uid||s.userId||s.authorId||s.ownerId||s.username||"").trim();}
function normalizeStoryUsername(value){return String(value||"").trim().replace(/^@/,"").toLowerCase();}
function storyProfilePhoto(user){return user&&(user.photoURL||user.profilePicture||user.avatar||user.photoUrl)||"";}
function storyCircleMarkup(group,isMine,ownPhoto){
  const first=group.stories[0],photo=isMine?ownPhoto:group.photoURL;
  const name=isMine?"Your story":(group.displayName||group.username||"Member");
  const image=photo?'<img class="story-avatar story-profile-avatar" src="'+esc(photo)+'" alt="'+esc(name)+'" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="story-avatar-fallback" hidden>'+esc((name.trim()[0]||"U").toUpperCase())+'</span>':'<span class="story-avatar-fallback">'+esc((name.trim()[0]||"U").toUpperCase())+'</span>';
  return '<div class="story-item story-group-item'+(isMine?' story-own-group':'')+'" data-story-group="'+esc(group.ownerId)+'" data-story-id="'+esc(first?first.id:"")+'"><span class="story-group-photo-wrap">'+image+(isMine?'<button type="button" class="story-add-badge" data-story-add aria-label="Add to your story">+</button>':'')+'</span><span class="story-name">'+esc(name)+'</span></div>';
}
function watchStories(){
 if(stopStories)stopStories();
 stopStories=db.collection("stories").orderBy("createdAt","desc").limit(150).onSnapshot(async snapshot=>{
  const now=Date.now(),groups=new Map();storyDocumentsById=new Map();
  snapshot.docs.forEach(doc=>{const s=doc.data()||{},created=s.createdAt?.toMillis?.()||0,expires=s.expiresAt?.toMillis?.()||created+86400000;if(!created||expires<=now)return;const ownerId=normalizeStoryOwner(s);console.log("[v5 stories] document:",{documentId:doc.id,uid:s.uid||"",userId:s.userId||"",authorId:s.authorId||"",ownerId:s.ownerId||"",username:s.username||"",normalizedOwnerId:ownerId});if(!ownerId)return;const entry={id:doc.id,data:s};storyDocumentsById.set(doc.id,entry);if(!groups.has(ownerId))groups.set(ownerId,{ownerId,stories:[],username:s.username||"",displayName:s.displayName||s.username||"Member",photoURL:s.photoURL||s.profilePicture||s.avatar||""});const g=groups.get(ownerId);g.stories.push(entry);if(!g.photoURL)g.photoURL=s.photoURL||s.profilePicture||s.avatar||"";});
  storyGroupsByOwner=groups;const uid=String(me?.uid||""),myName=normalizeStoryUsername(profile&&(profile.username||profile.displayName));let mine=null;const others=[];
  for(const g of groups.values()){g.stories.sort((x,y)=>(x.data.createdAt?.toMillis?.()||0)-(y.data.createdAt?.toMillis?.()||0));if(g.ownerId===uid||(myName&&normalizeStoryUsername(g.username)===myName)){if(!mine)mine={...g,stories:[]};mine.stories.push(...g.stories);}else others.push(g);}
  const ownPhoto=storyProfilePhoto(profile);if(mine&&!mine.photoURL&&uid){try{const us=await db.collection("users").doc(uid).get();if(us.exists)mine.photoURL=storyProfilePhoto(us.data()||{});}catch(e){console.warn("Own avatar lookup failed:",e);}}
  await Promise.all(others.map(async g=>{if(!g.photoURL){try{const us=await db.collection("users").doc(g.ownerId).get();if(us.exists)g.photoURL=storyProfilePhoto(us.data()||{});}catch(e){console.warn("Story avatar lookup failed:",e);}}g.isViewed=g.stories.length>0&&g.stories.every(x=>Array.isArray(x.data.viewedBy)&&x.data.viewedBy.includes(me.uid));}));
  const circle=(g,self)=>{const photo=self?(mine?.photoURL||ownPhoto):g.photoURL,name=self?"Your story":(g.displayName||g.username||"Member"),first=g.stories[0];const img=photo?'<img class="story-avatar story-profile-avatar" src="'+esc(photo)+'" alt="'+esc(name)+'" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="story-avatar-fallback" hidden>'+esc((name[0]||"U").toUpperCase())+'</span>':'<span class="story-avatar-fallback">'+esc((name[0]||"U").toUpperCase())+'</span>';return '<div class="story-item story-group-item'+(self?' story-own-group':'')+(!self&&g.isViewed?' is-viewed':'')+'" data-story-group="'+esc(g.ownerId)+'" data-story-id="'+esc(first?.id||"")+'"><span class="story-group-photo-wrap">'+img+(self?'<button type="button" class="story-add-badge" data-story-add aria-label="Add to your story">+</button>':'')+'</span><span class="story-name">'+esc(name)+'</span></div>';};
  const unviewed=others.filter(g=>!g.isViewed),viewed=others.filter(g=>g.isViewed),out=[];if(mine)out.push(circle(mine,true));else out.push('<div class="story-item story-group-item story-own-group" data-story-group="my-story"><span class="story-group-photo-wrap">'+(ownPhoto?'<img class="story-avatar" src="'+esc(ownPhoto)+'" alt="Your story">':'<span class="story-avatar-fallback">Y</span>')+'<button type="button" class="story-add-badge" data-story-add>+</button></span><span class="story-name">Your story</span></div>');unviewed.concat(viewed).forEach(g=>out.push(circle(g,false)));$("#storiesList").innerHTML=out.join("");
  console.log("[v5 stories] Grouping result:",{activeStoryDocuments:storyDocumentsById.size,groupedOwners:groups.size,yourStoryDocuments:mine?.stories.length||0,unviewedUsers:unviewed.length,viewedUsers:viewed.length,renderedCircles:$("#storiesList").querySelectorAll(".story-group-item").length});
 },err=>console.error("[v5 stories] listener failed:",err));
}
let activeStoryItem=null,activeStoryRef=null,activeStoryData=null,storyProgressTimer=null,stopStoryComments=null;
const STORY_DURATION_MS=15000;
function stopStoryPlayback(){
  if(storyProgressTimer){clearTimeout(storyProgressTimer);storyProgressTimer=null;}
  if(stopStoryComments){stopStoryComments();stopStoryComments=null;}
  const bar=document.querySelector(".story-viewer-progress i");
  if(bar){bar.style.animation="none";bar.style.width="0%";}
}
function renderStoryComments(snapshot){
  const list=$("#storyCommentsList");
  list.innerHTML=snapshot.docs.map(doc=>{
    const c=doc.data();
    return '<div class="story-comment"><b>'+esc(c.displayName||"Member")+'</b><span>'+esc(c.text||"")+'</span></div>';
  }).join("")||'<p class="story-comments-empty">No comments yet. Be the first to comment.</p>';
  list.scrollTop=list.scrollHeight;
}
function storyViewedAgo(value){
  const date=value&&value.toDate?value.toDate():(value instanceof Date?value:new Date(value||0));
  if(!date||Number.isNaN(date.getTime()))return "Viewed recently";
  const ms=Math.max(0,Date.now()-date.getTime()),mins=Math.floor(ms/60000);
  if(mins<1)return "Viewed just now";
  if(mins<60)return "Viewed "+mins+"m ago";
  const hours=Math.floor(mins/60);
  if(hours<24)return "Viewed "+hours+"h ago";
  const days=Math.floor(hours/24);
  return "Viewed "+days+"d ago";
}
async function getStoryViewerProfile(viewDoc){
  const data=viewDoc.data()||{};
  let user={};
  if(!data.photoURL||!data.username||!data.displayName){
    try{const snap=await db.collection("users").doc(viewDoc.id).get();if(snap.exists)user=snap.data()||{};}catch(err){console.warn("Could not load story viewer profile:",err);}
  }
  const username=data.username||user.username||"";
  const displayName=data.displayName||user.displayName||username||"User";
  const photoURL=data.photoURL||user.photoURL||user.profilePicture||user.avatar||"";
  const gender=data.gender||user.gender||"";
  const when=data.viewedAt||data.createdAt||null;
  const avatarHtml=photoURL
    ? '<img class="story-viewer-photo" src="'+esc(photoURL)+'" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'story-viewer-initial\',textContent:'+JSON.stringify(initials(displayName))+'}))">'
    : '<span class="story-viewer-initial">'+esc(initials(displayName))+'</span>';
  return {uid:viewDoc.id,username,displayName,photoURL,gender,when,avatarHtml};
}
async function refreshStoryViewCount(ref,story){
  const count=$("#storyViewCountNumber"),stack=$("#storyViewAvatarStack");
  if(story.uid===me.uid){
    const views=await ref.collection("views").get();
    count.textContent=String(views.size);
    $("#storyViewCount").disabled=false;
    const people=await Promise.all(views.docs.map(getStoryViewerProfile));
    stack.innerHTML=people.slice(0,3).map(p=>'<span class="story-view-stack-avatar">'+(p.photoURL?'<img src="'+esc(p.photoURL)+'" alt="" onerror="this.style.display=\'none\'">':'<span>'+esc(initials(p.displayName))+'</span>')+'</span>').join("");
    $("#storyViewersList").innerHTML=people.map(p=>'<div class="story-viewer-row" data-viewer-uid="'+esc(p.uid)+'">'+(p.photoURL?'<img class="story-viewer-photo" src="'+esc(p.photoURL)+'" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'story-viewer-initial\',textContent:'+JSON.stringify(initials(p.displayName))+'}))">':'<span class="story-viewer-initial">'+esc(initials(p.displayName))+'</span>')+'<span class="story-viewer-details"><strong>'+esc(p.username||p.displayName)+'</strong><small>'+esc(storyViewedAgo(p.when))+'</small></span></div>').join("")||'<p class="story-viewers-empty">No one has viewed this story yet.</p>';
  }else{
    count.textContent=String(Number(story.viewCount)||0);
    $("#storyViewCount").disabled=true;
    stack.innerHTML="";
    $("#storyViewersList").innerHTML="";
  }
  $("#storyViews").classList.add("hidden");
}
let activeStoryGroupEntries=[],activeStoryGroupIndex=0,activeStoryGroupKey="";
function storyImageSource(s){return s.imageUrl||(s.imageData?"data:image/jpeg;base64,"+s.imageData:"");}
function storyOwnerUid(s){return String(s.uid||s.userId||s.authorId||s.ownerId||"");}
function startStoryProgress(){const bars=[...$("#storyViewerProgress").querySelectorAll("i")],bar=bars[activeStoryGroupIndex];if(!bar)return;bars.forEach((b,i)=>{b.style.transition="none";b.style.width=i<activeStoryGroupIndex?"100%":"0%";});void bar.offsetWidth;bar.style.transition="width 5s linear";bar.style.width="100%";storyProgressTimer=setTimeout(()=>advanceStory(1),5000);}
async function resolveStoryOwnerUid(s){const uid=storyOwnerUid(s);if(uid)return uid;const username=String(s.username||"").replace(/^@/,"");if(username){const q=await db.collection("users").where("username","==",username).limit(1).get();if(!q.empty)return q.docs[0].id;}return "";}
async function markStoryViewed(ref,s){if(!me?.uid)return;const owner=storyOwnerUid(s),viewRef=ref.collection("views").doc(me.uid);try{await db.runTransaction(async tx=>{const fresh=await tx.get(ref);if(!fresh.exists)return;const cur=fresh.data()||{},updates={viewedBy:firebase.firestore.FieldValue.arrayUnion(me.uid)};if(owner!==me.uid){const v=await tx.get(viewRef);if(!v.exists){tx.set(viewRef,{uid:me.uid,username:profile.username||"",displayName:profile.displayName||profile.username||"Member",photoURL:profile.photoURL||"",gender:profile.gender||"",viewedAt:serverTime(),createdAt:serverTime()});updates.viewCount=(Number(cur.viewCount)||0)+1;}}tx.update(ref,updates);});}catch(e){console.warn("[v5 stories] viewedBy save failed:",e);}}
async function openStoryItem(item){if(!item)return;stopStoryPlayback();activeStoryItem=item;const key=item.dataset.storyGroup||"",group=storyGroupsByOwner.get(key);activeStoryGroupEntries=group?group.stories.slice():[];if(!activeStoryGroupEntries.length&&item.dataset.storyId)activeStoryGroupEntries=[{id:item.dataset.storyId,data:{}}];if(!activeStoryGroupEntries.length)return;activeStoryGroupEntries.sort((x,y)=>(x.data.createdAt?.toMillis?.()||0)-(y.data.createdAt?.toMillis?.()||0));activeStoryGroupIndex=0;activeStoryGroupKey=key;$("#storyViewerProgress").innerHTML=activeStoryGroupEntries.map(()=>'<span class="story-progress-segment"><i></i></span>').join("");document.body.classList.add("story-open");show($("#storyViewer"),true);await renderActiveStory();}
async function renderActiveStory(){stopStoryPlayback();const entry=activeStoryGroupEntries[activeStoryGroupIndex];if(!entry){closeStoryViewer();return;}try{const ref=db.collection("stories").doc(entry.id),snap=await ref.get();if(!snap.exists){advanceStory(1);return;}const s=snap.data()||{},created=s.createdAt?.toMillis?.()||0,expires=s.expiresAt?.toMillis?.()||created+86400000;if(!created||expires<=Date.now()){advanceStory(1);return;}entry.data=s;activeStoryRef=ref;activeStoryData=s;$("#viewStoryImage").src=storyImageSource(s);$("#viewStoryName").textContent=s.displayName||s.username||"Story";let photo=s.photoURL||s.profilePicture||s.avatar||"",owner=storyOwnerUid(s);if(!photo&&owner){try{const us=await db.collection("users").doc(owner).get();if(us.exists){const u=us.data()||{};photo=u.photoURL||u.profilePicture||u.avatar||"";}}catch(e){console.warn("Story avatar lookup failed:",e);}}const name=s.displayName||s.username||"Member",root=$("#storyViewer .story-viewer-avatar");root.innerHTML=photo?'<img class="story-header-photo" src="'+esc(photo)+'" alt="'+esc(name)+'">':'<span class="story-header-initial">'+esc(initials(name))+'</span>';const im=root.querySelector("img");if(im)im.onerror=()=>im.replaceWith(Object.assign(document.createElement("span"),{className:"story-header-initial",textContent:initials(name)}));$("#storyReplyInput").placeholder="Reply to "+(s.username||name)+"...";$("#storyReplyInput").value="";$("#storyReactionStatus").textContent="";await refreshStoryViewCount(ref,s);await markStoryViewed(ref,s);const fresh=await ref.get();if(fresh.exists){entry.data=fresh.data();activeStoryData=entry.data;$("#storyViewCountNumber").textContent=String(Number(activeStoryData.viewCount)||0);}startStoryProgress();}catch(e){console.error("[v5 stories] viewer error:",e);connectToast("Could not open story: "+e.message);}}
function advanceStory(direction){if(storyProgressTimer){clearTimeout(storyProgressTimer);storyProgressTimer=null;}const n=activeStoryGroupIndex+direction;if(n>=0&&n<activeStoryGroupEntries.length){activeStoryGroupIndex=n;const bars=[...$("#storyViewerProgress").querySelectorAll("i")];bars.forEach((b,i)=>{b.style.transition="none";b.style.width=i<n?"100%":"0%";});renderActiveStory();}else if(direction>0)closeStoryViewer();}
function closeStoryViewer(){stopStoryPlayback();show($("#storyViewer"),false);document.body.classList.remove("story-open");$("#viewStoryImage").removeAttribute("src");$("#storyViews").classList.add("hidden");activeStoryItem=null;activeStoryRef=null;activeStoryData=null;activeStoryGroupEntries=[];activeStoryGroupIndex=0;activeStoryGroupKey="";}
$("#storiesList").onclick=e=>{const add=e.target.closest("[data-story-add]");if(add){e.preventDefault();e.stopPropagation();$("#storyImage").click();return;}const item=e.target.closest(".story-group-item[data-story-id]");if(item)openStoryItem(item);};
$("#storyViewer").addEventListener("click",e=>{const zone=e.target.closest("[data-story-side]");if(zone){e.preventDefault();e.stopPropagation();advanceStory(zone.dataset.storySide==="next"?1:-1);}});
$("#storyViewCount").onclick=()=>{if(activeStoryData&&storyOwnerUid(activeStoryData)===me.uid)$("#storyViews").classList.remove("hidden");};
$("#storyViews").addEventListener("click",e=>{if(e.target.closest("[data-close-story-views]"))$("#storyViews").classList.add("hidden");});
async function sendStoryReply(value){if(!activeStoryData||!me)return;const owner=await resolveStoryOwnerUid(activeStoryData);if(!owner)throw new Error("Could not find story owner's account.");if(owner===me.uid){$("#storyReactionStatus").textContent="You cannot reply to your own story.";return;}const user=await db.collection("users").doc(owner).get();if(!user.exists)throw new Error("Story owner profile unavailable.");await openFriendChat(owner);const chat=db.collection("chats").doc(chatId(me.uid,owner));await chat.collection("messages").add({uid:me.uid,displayName:profile.displayName||profile.username||"Member",type:"storyReply",storyId:activeStoryRef.id,storyThumbnail:storyImageSource(activeStoryData),storyOwnerUid:owner,storyOwnerName:activeStoryData.username||activeStoryData.displayName||"Member",replyLabel:"Replied to story",text:String(value||"").slice(0,300),createdAt:serverTime()});await chat.set({members:[me.uid,owner],updatedAt:serverTime()},{merge:true});notify(owner,"message","Replied to your story.",profile.displayName||profile.username||"Member").catch(e=>console.warn(e));closeStoryViewer();}
document.querySelectorAll("[data-story-reaction]").forEach(b=>b.onclick=async()=>{try{await sendStoryReply(b.dataset.storyReaction);}catch(e){$("#storyReactionStatus").textContent=e.message;}});
$("#storyReplyForm").onsubmit=async e=>{e.preventDefault();const input=$("#storyReplyInput"),value=input.value.trim();if(!value)return;const b=$("#storyReplySend");b.disabled=true;try{await sendStoryReply(value);}catch(err){$("#storyReactionStatus").textContent=err.message;}finally{b.disabled=false;}};
$("#closeStory").onclick=closeStoryViewer;
/* Full-screen post discussion and reaction directory */
let socialPostSort="Recent";
let activeSocialPostId=null;
function socialTime(value){try{const d=value&&value.toDate?value.toDate():new Date(value);return d.toLocaleString();}catch(_){return "";}}
function ensureSocialOverlay(){
  let root=document.getElementById("socialPostOverlay");
  if(root)return root;
  root=document.createElement("div");
  root.id="socialPostOverlay";
  root.className="social-overlay hidden";
  root.innerHTML='<section class="social-overlay-panel" role="dialog" aria-modal="true" aria-label="Post and comments"><header class="social-overlay-header"><button type="button" data-social-close aria-label="Back">←</button><strong id="socialOverlayTitle">Post & Comments</strong><button type="button" data-social-menu aria-label="Post options">⋮</button></header><div id="socialOverlayBody" class="social-overlay-body"></div><form id="socialOverlayCommentForm" class="social-overlay-composer"><div class="social-compose-state hidden" data-social-compose-state></div><button type="button" class="composer-avatar-button" data-open-own-profile aria-label="Open my profile"></button><input name="comment" maxlength="300" placeholder="Write a comment..." required><button class="primary" type="submit">Send</button></form></section>';
  document.body.appendChild(root);
  updateComposerAvatars();
  root.addEventListener("click",async e=>{
    if(e.target.closest("[data-open-own-profile]")){setPage("profile");return;}
    if(e.target===root||e.target.closest("[data-social-close]")){root.classList.add("hidden");activeSocialPostId=null;return;}
    const sort=e.target.closest("[data-social-sort]");
    if(sort){socialPostSort=sort.dataset.socialSort;await openSocialPost(activeSocialPostId);return;}
    const reaction=e.target.closest("[data-social-reaction-filter]");
    if(reaction){const filter=reaction.dataset.socialReactionFilter;await showSocialReactionList(activeSocialPostId,filter==="All"?"all":filter);return;}
    if(e.target.closest("[data-social-menu]")){showSocialPostMenu();return;}
    if(e.target.closest("[data-social-like]")){const ref=db.collection("posts").doc(activeSocialPostId),reaction=ref.collection("reactions").doc(me.uid);await db.runTransaction(async tx=>{const snap=await tx.get(reaction);if(snap.exists&&snap.data().emoji==="👍")tx.delete(reaction);else tx.set(reaction,{uid:me.uid,emoji:"👍",createdAt:serverTime()});});await openSocialPost(activeSocialPostId);return;}
    if(e.target.closest("[data-social-scroll-comments]")){$("#socialOverlayCommentForm input").focus();return;}
    if(e.target.closest("[data-social-share]")){const url=location.href.split("#")[0]+"#post-"+activeSocialPostId;try{if(navigator.share)await navigator.share({title:"Connect Social post",url});else if(navigator.clipboard)await navigator.clipboard.writeText(url);else throw new Error("Sharing is not available on this device.");}catch(err){if(err.name!=="AbortError")connectToast("Could not share this post: "+err.message);}return;}
    const action=e.target.closest("[data-social-action]");
    if(action){await runSocialPostAction(action.dataset.socialAction);return;}
    if(e.target.closest("[data-social-menu-item]")){const item=e.target.closest("[data-social-menu-item]");await runSocialPostAction(item.dataset.socialMenuItem);return;}
    if(e.target.closest("[data-social-back-list]")){await openSocialPost(activeSocialPostId);return;}
  });
  root.querySelector("#socialOverlayCommentForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!activeSocialPostId||!me)return;
    const input=e.currentTarget.elements.comment;const text=input.value.trim();if(!text)return;
    try{
      const ref=db.collection("posts").doc(activeSocialPostId);
      await ref.collection("comments").add({uid:me.uid,displayName:profile.displayName,username:profile.username,photoURL:profile.photoURL||"",text,createdAt:serverTime()});
      const post=await ref.get(),p=post.data();
      if(p&&p.uid!==me.uid)await notify(p.uid,"comment",profile.displayName+" commented on your post.",profile.displayName,{text:p.text||"",hasPhoto:!!p.imageData},{postId:activeSocialPostId});
      input.value="";await openSocialPost(activeSocialPostId);
    }catch(err){connectToast("Could not send comment: "+err.message);}
  });
  return root;
}
async function openSocialPost(postId){
  if(!postId)return;
  activeSocialPostId=postId;
  const root=ensureSocialOverlay(),body=root.querySelector("#socialOverlayBody");
  root.classList.remove("hidden");body.innerHTML='<p class="muted">Loading post and comments…</p>';
  try{
    const ref=db.collection("posts").doc(postId),snap=await ref.get();
    if(!snap.exists){body.innerHTML='<p class="muted">This post is no longer available.</p>';return;}
    const p=snap.data();
    const [comments,reactions]=await Promise.all([ref.collection("comments").get(),ref.collection("reactions").get()]);
    const docs=comments.docs.slice();
    const sortTime=d=>{const x=d.data();return (x.updatedAt||x.createdAt)?.toMillis?.()||0;};
    docs.sort((a,b)=>socialPostSort==="Oldest"?sortTime(a)-sortTime(b):sortTime(b)-sortTime(a));
    const reactionCounts={};reactions.docs.forEach(d=>{const em=d.data().emoji;reactionCounts[em]=(reactionCounts[em]||0)+1;});
    const total=reactions.size;
    const commentsHtml=docs.map(d=>{const c=d.data();return '<article class="social-comment-row">'+avatar(c.photoURL,c.displayName||c.username,c.gender)+'<div class="social-comment-content"><div class="social-comment-bubble"><b>'+verifiedName(c.uid,c.displayName||c.username||"Member",c.verified===true)+'</b><p>'+esc(c.text||"")+'</p><small>'+esc(socialTime(c.createdAt))+'</small></div></div></article>';}).join("");
    body.innerHTML='<article class="social-full-post"><div class="post-head">'+avatar(p.photoURL,p.displayName||p.username,p.gender)+'<div><b>'+verifiedName(p.uid,p.displayName||p.username||"Member",p.verified)+'</b><small>@'+esc(p.username||"")+' · '+esc(socialTime(p.createdAt))+'</small></div></div>'+(p.text?captionMarkup(p.text):"")+(p.imageData?'<img class="social-full-post-image" src="data:image/jpeg;base64,'+esc(p.imageData)+'" alt="Post image">':'')+'<div class="social-post-counts"><button type="button" data-social-reaction-filter="all">'+Object.entries(reactionCounts).map(([e,n])=>e+" "+n).join(" ")+' · '+total+' reactions</button><span>'+docs.length+' comments</span></div><div class="social-full-post-actions"><button type="button" data-social-like>👍 Like</button><button type="button" data-social-scroll-comments>💬 Comment</button><button type="button" data-social-share>↗ Share</button></div></article><div class="social-comments-heading"><h3>All comments</h3><span>'+docs.length+'</span></div><nav class="social-comment-sorts">'+["Recent","Newest","Oldest"].map(s=>'<button type="button" data-social-sort="'+s+'" class="'+(socialPostSort===s?"active":"")+'">'+s+'</button>').join("")+'</nav><div class="social-comments-list">'+(commentsHtml||'<p class="muted">No comments yet. Be the first to comment.</p>')+'</div>';
    body.querySelectorAll("[data-social-reaction-filter]").forEach(b=>b.addEventListener("click",()=>showSocialReactionList(postId,"all")));
    const counts=body.querySelector(".social-post-counts button");
    counts.addEventListener("click",()=>showSocialReactionList(postId,"all"));
  }catch(err){body.innerHTML='<p class="muted">Could not load this post: '+esc(err.message)+'</p>';}
}
async function showSocialReactionList(postId,emoji){
  const body=ensureSocialOverlay().querySelector("#socialOverlayBody");
  body.innerHTML='<button type="button" class="social-back-list" data-social-back-list>← Back to comments</button><h3>People who reacted</h3><nav class="social-reaction-filters">'+["All","👍","❤️","🤗","😂","😮","😢","😡"].map(x=>'<button type="button" data-social-reaction-filter="'+x+'" class="'+((emoji===x)||(emoji==="all"&&x==="All")?"active":"")+'">'+x+'</button>').join("")+'</nav><p class="muted">Loading reactions…</p>';
  try{
    const snap=await db.collection("posts").doc(postId).collection("reactions").get();
    const rows=snap.docs.filter(d=>emoji==="all"||d.data().emoji===emoji);
    const users=await Promise.all(rows.map(async d=>{const x=d.data();let u={};try{const s=await db.collection("users").doc(x.uid).get();if(s.exists)u=s.data();}catch(_){}return {uid:x.uid,emoji:x.emoji,...u};}));
    const filters=body.querySelector(".social-reaction-filters").outerHTML;
    body.innerHTML='<button type="button" class="social-back-list" data-social-back-list>← Back to comments</button><h3>'+(emoji==="all"?"All reactions":emoji+" reactions")+' ('+users.length+')</h3>'+filters+'<div class="social-reaction-users">'+(users.map(u=>'<div class="social-reaction-user">'+avatar(u.photoURL,u.displayName||u.username,u.gender)+'<b>'+verifiedName(u.uid,u.displayName||u.username||"Member",u.verified===true)+'</b><span>'+u.emoji+'</span></div>').join("")||'<p class="muted">No reactions in this list yet.</p>')+'</div>';
  }catch(err){body.innerHTML='<p class="muted">Could not load reactions: '+esc(err.message)+'</p>';}
}
function showSocialPostMenu(){
  const old=document.getElementById("socialPostActionMenu");if(old)old.remove();
  const menu=document.createElement("div");menu.id="socialPostActionMenu";menu.className="social-action-menu";
  menu.innerHTML='<button type="button" data-social-menu-item="share">↗ Share post</button><button type="button" data-social-menu-item="download">↓ Download post</button><button type="button" data-social-menu-item="report">⚑ Report post</button>';
  ensureSocialOverlay().querySelector(".social-overlay-header").appendChild(menu);
}
async function runSocialPostAction(action){
  const ref=db.collection("posts").doc(activeSocialPostId);
  try{
    const snap=await ref.get();if(!snap.exists)return;const p=snap.data();
    if(action==="share"){
      const url=location.href.split("#")[0]+"#post-"+activeSocialPostId;
      if(navigator.share)await navigator.share({title:"Connect Social post",text:p.text||"Check out this post",url});
      else if(navigator.clipboard){await navigator.clipboard.writeText(url);connectToast("Post link copied.");}
      else connectToast("Sharing is not supported on this browser.");
    }else if(action==="download"){
      const a=document.createElement("a");if(p.imageData){a.href="data:image/jpeg;base64,"+p.imageData;a.download="connect-social-post-"+activeSocialPostId+".jpg";}else{const blob=new Blob([String(p.text||"Connect Social post")],{type:"text/plain;charset=utf-8"});a.href=URL.createObjectURL(blob);a.download="connect-social-post-"+activeSocialPostId+".txt";}a.click();if(a.href.startsWith("blob:"))setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }else if(action==="report"){
      const details=prompt("Why are you reporting this post?");if(!details)return;
      await db.collection("reports").add({uid:me.uid,postId:activeSocialPostId,details:details.slice(0,1500),status:"open",createdAt:serverTime()});
      connectToast("Report submitted for review.");
    }
    const menu=document.getElementById("socialPostActionMenu");if(menu)menu.remove();
  }catch(err){connectToast("Could not complete this action: "+err.message);}
}
document.addEventListener("click",e=>{const toggle=e.target.closest("[data-caption-toggle]");if(toggle){const caption=toggle.parentElement.querySelector(".post-caption");if(!caption||toggle.hidden)return;const expanded=caption.classList.toggle("is-expanded");caption.classList.toggle("is-collapsed",!expanded);toggle.textContent=expanded?"See less ∧":"... See more ∨";toggle.setAttribute("aria-expanded",expanded?"true":"false");return;}
  const comment=e.target.closest('#posts [data-action="comment"], #myProfilePosts [data-action="comment"]');
  if(comment){e.preventDefault();openSocialPost(comment.dataset.id);return;}
  const counts=e.target.closest("#posts .reaction-counts button, #myProfilePosts .reaction-counts button");
  if(counts){const post=counts.closest(".post");if(post)showSocialReactionList(post.id.replace("post-",""),counts.dataset.emoji||"all");}
});

const handlePostAction=async e=>{
  const b=e.target.closest("button[data-action]");
  if(!b)return;
  const id=b.dataset.id;

  if(b.dataset.action==="delete"){
    if(!confirm("Delete this post?"))return;
    const ref=db.collection("posts").doc(id);
    const snap=await ref.get();
    if(!snap.exists||snap.data().uid!==me.uid){
      connectToast("You can only delete your own posts.");
      return;
    }
    await ref.delete();
  }else if(b.dataset.action==="reaction-picker"){
  const picker=b.closest(".post")?.querySelector(".reaction-picker");
  if(picker)picker.classList.toggle("hidden");

}else if(b.dataset.action==="react"){
  const ref=db.collection("posts").doc(id);
  const reaction=ref.collection("reactions").doc(me.uid);
  const emoji=b.dataset.reaction;

  await db.runTransaction(async t=>{
    const s=await t.get(reaction);

    if(s.exists&&s.data().emoji===emoji){
      t.delete(reaction);
    }else{
      t.set(reaction,{
        uid:me.uid,
        emoji:emoji,
        createdAt:serverTime()
      });
    }
  });

  const picker=b.closest(".post")?.querySelector(".reaction-picker");
  if(picker)picker.classList.add("hidden");

}else if(b.dataset.action==="like"){
    const ref=db.collection("posts").doc(id);
    const like=ref.collection("likes").doc(me.uid);
    let added=false;

    await db.runTransaction(async t=>{
      const s=await t.get(like);
      if(s.exists){
        t.delete(like);
        t.update(ref,{likeCount:firebase.firestore.FieldValue.increment(-1)});
      }else{
        t.set(like,{uid:me.uid,createdAt:serverTime()});
        t.update(ref,{likeCount:firebase.firestore.FieldValue.increment(1)});
        added=true;
      }
    });

    if(added){
      const post=await ref.get(),owner=post.data();
      if(owner&&owner.uid!==me.uid){
        await notify(owner.uid,"like",profile.displayName+" liked your post.",profile.displayName,{text:owner.text||"",hasPhoto:!!owner.imageData},{postId:id});
      }
    }
  }else{
    const input=b.closest(".post")?.querySelector(".comments");
    input.scrollIntoView({behavior:"smooth",block:"center"});
  }
};
$("#posts").onclick=handlePostAction;
$("#myProfilePosts").onclick=handlePostAction;
const handlePostComment=async e=>{if(!e.target.matches(".comment-form"))return;e.preventDefault();const id=e.target.dataset.post,text=e.target.comment.value.trim();if(!text)return;const postRef=db.collection("posts").doc(id);await postRef.collection("comments").add({
  uid:me.uid,
  displayName:profile.displayName,
  username:profile.username,
  photoURL:profile.photoURL||"",
  text,
  createdAt:serverTime()
});
const postSnap=await postRef.get(),postData=postSnap.data();if(postData&&postData.uid!==me.uid)await notify(postData.uid,"comment",profile.displayName+" commented on your post.",profile.displayName,{text:postData.text||"",hasPhoto:!!postData.imageData},{postId:id});e.target.reset();};
$("#posts").onsubmit=handlePostComment;
$("#myProfilePosts").onsubmit=handlePostComment;
 async function loadComments(){/* Comments are loaded lazily when a post is opened; comment submissions are stored in Firestore. */}
async function refreshFollowButtons(root=document){await Promise.all([...root.querySelectorAll("[data-follow-uid]")].map(async b=>{if(b.dataset.followUid===me.uid){b.remove();return;}try{const s=await db.collection("users").doc(me.uid).collection("following").doc(b.dataset.followUid).get();b.textContent=s.exists?"Following":"Follow";b.classList.toggle("primary",s.exists);}catch(e){console.warn("Follow status unavailable:",e);}}));}
async function loadOwnFollowStats(){try{const [friends,followers,following]=await Promise.all([db.collection("users").doc(me.uid).collection("friends").get(),db.collection("users").doc(me.uid).collection("followers").get(),db.collection("users").doc(me.uid).collection("following").get()]);const el=$("#myFollowStats");if(el)el.innerHTML="<b>"+followers.size+"</b> Followers <span>·</span> <b>"+following.size+"</b> Following";const own=$("#myOwnProfileStats");if(own)own.innerHTML="<span><b>"+friends.size+"</b> Friends</span><span><b>"+followers.size+"</b> Followers</span><span><b>"+following.size+"</b> Following</span>";}catch(e){console.warn("Could not load follow counts:",e);}}
async function loadFriendSuggestions(){try{
  const [s,myFriends,myFollowing]=await Promise.all([
    db.collection("users").where("verified","==",true).limit(100).get(),
    db.collection("users").doc(me.uid).collection("friends").get(),
    db.collection("users").doc(me.uid).collection("following").get()
  ]);
  const myFriendIds=new Set(myFriends.docs.map(d=>d.id));
  const myFollowingIds=new Set(myFollowing.docs.map(d=>d.id));
  const candidates=s.docs.filter(d=>
    d.data().verified===true&&d.id!==me.uid&&!myFriendIds.has(d.id)&&!myFollowingIds.has(d.id)
  );
  const cards=await Promise.all(candidates.slice(0,12).map(d=>
    personCardWithMutual({...d.data(),uid:d.id},myFriendIds)
  ));
  const target=$("#friendSuggestions");
  if(!target)return;
  target.innerHTML=cards.filter(Boolean).slice(0,6).join("")||
    '<p class="muted">No verified accounts to suggest yet</p>';
  await refreshFollowButtons(target);
}catch(e){
  const target=$("#friendSuggestions");
  if(target)target.innerHTML='<p class="muted">Could not load verified account suggestions: '+esc(e.message)+'</p>';
}}

async function loadFindFriends(){
  const error=$("#findPageError");
  if(error){error.textContent="";error.classList.add("hidden");}
  try{
    if(!me)throw new Error("Please sign in to find people.");
    await loadFriendSuggestions();
    const suggestions=$("#friendSuggestions");
    if(suggestions&&suggestions.textContent.includes("Could not load verified account suggestions:")){
      throw new Error(suggestions.textContent.replace("Could not load verified account suggestions:","").trim());
    }
  }catch(err){
    if(error){error.textContent="Could not load Find: "+err.message;error.classList.remove("hidden");}
    else if($("#searchResults"))$("#searchResults").innerHTML='<p class="muted">Could not load Find: '+esc(err.message)+'</p>';
  }
}
async function loadFriends(){
  const error=$("#friendsPageError");
  if(error){error.textContent="";error.classList.add("hidden");}
  try{
    if(!me)throw new Error("Please sign in to view friends.");
    const snapshot=await db.collection("users").doc(me.uid).collection("friends").get();
    const users=await Promise.all(snapshot.docs.map(doc=>db.collection("users").doc(doc.id).get()));
    const friends=users.filter(doc=>doc.exists&&doc.id!==me.uid).map(doc=>({...doc.data(),uid:doc.id}));
    const heading=$("#friendsHeading");
    if(heading)heading.textContent="Your friends ("+friends.length+")";
    const list=$("#friendsList");
    if(list)list.innerHTML=friends.map(friendListCard).join("")||'<p class="muted">No friends yet. Find people to connect.</p>';
    if(typeof watchRequests==="function")watchRequests();
  }catch(err){
    if(error){error.textContent="Could not load Friends: "+err.message;error.classList.remove("hidden");}
    else if($("#friendsList"))$("#friendsList").innerHTML='<p class="muted">Could not load Friends: '+esc(err.message)+'</p>';
  }
}
async function loadChats(){
  const error=$("#messagePageError");
  if(error){error.textContent="";error.classList.add("hidden");}
  try{
    if(!me)throw new Error("Please sign in to view messages.");
    const snapshot=await db.collection("users").doc(me.uid).collection("friends").get();
    const users=await Promise.all(snapshot.docs.map(doc=>db.collection("users").doc(doc.id).get()));
    const friends=users.filter(doc=>doc.exists&&doc.id!==me.uid).map(doc=>({...doc.data(),uid:doc.id}));
    const liveProfiles=Object.fromEntries(friends.map(friend=>[friend.uid,friend]));
    watchChatPreviews(friends.map(friend=>friend.uid));
    watchChatPreviews.liveProfiles=liveProfiles;
    renderChatContacts(friends);
  }catch(err){
    if(error){error.textContent="Could not load Messages: "+err.message;error.classList.remove("hidden");}
    else if($("#chatContacts"))$("#chatContacts").innerHTML='<p class="muted">Could not load Messages: '+esc(err.message)+'</p>';
  }
}

document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-follow-uid]");
  if(!b)return;
  const target=b.dataset.followUid;
  if(!me||target===me.uid)return;
  b.disabled=true;
  try{
    const followingRef=db.collection("users").doc(me.uid).collection("following").doc(target);
    const followersRef=db.collection("users").doc(target).collection("followers").doc(me.uid);
    const exists=await followingRef.get();
    const batch=db.batch();
    if(exists.exists){batch.delete(followingRef);batch.delete(followersRef);}
    else{batch.set(followingRef,{uid:target,createdAt:serverTime()});batch.set(followersRef,{uid:me.uid,createdAt:serverTime()});}
    await batch.commit();
    if(!exists.exists)await notify(target,"follow",profile.displayName+" started following you.",profile.displayName,null,{profileUid:me.uid});
    b.textContent=exists.exists?"Follow":"Following";
    b.classList.toggle("primary",!exists.exists);
    const count=$("#publicFollowersCount");
    if(count){const n=await db.collection("users").doc(target).collection("followers").get();count.textContent=n.size;}
  }catch(err){connectToast("Could not update follow: "+err.message);b.disabled=false;}
});
$("#userSearch").oninput=()=>{
  const q=cleanName($("#userSearch").value);
  if(stopSearch)stopSearch();
  if(q.length<2){$("#searchResults").innerHTML='<p class="muted">Type at least 2 characters.</p>';return;}
  stopSearch=db.collection("users").orderBy("usernameLower").startAt(q).endAt(q+"\uf8ff").limit(15).onSnapshot(async s=>{
    const docs=s.docs.filter(d=>d.id!==me.uid);
    const myFriends=await db.collection("users").doc(me.uid).collection("friends").get();
    const myFriendIds=new Set(myFriends.docs.map(d=>d.id));
    const cards=await Promise.all(docs.map(d=>personCardWithMutual({...d.data(),uid:d.id},myFriendIds)));
    $("#searchResults").innerHTML=cards.join("")||'<p>No matching users found.</p>';
    await refreshFollowButtons($("#searchResults"));
  },err=>{
    console.warn("Find search listener failed:",err);
    showPageDiagnostic("searchPage",err,"User search permission/listener error");
    $("#searchResults").innerHTML='<p class="muted">'+esc("Search failed: "+err.message)+'</p>';
  });
};
document.addEventListener("click",async e=>{
  const b=e.target.closest("#searchResults [data-action=request], #friendSuggestions [data-action=request]");
  if(!b)return;
  const target=b.dataset.uid;
  try{
    const existing=await db.collection("friendRequests").where("from","==",me.uid).where("to","==",target).get();
    if(!existing.empty){connectToast("Request already sent.");return;}
    await db.collection("friendRequests").add({from:me.uid,to:target,fromName:profile.displayName,createdAt:serverTime(),status:"pending"});
    await notify(target,"friend_request",profile.displayName+" sent you a friend request.",profile.displayName);
    b.textContent="Request Sent";
    b.disabled=true;
  }catch(err){connectToast(err.message);}
});
function watchRequests(){if(stopRequests)stopRequests();stopRequests=db.collection("friendRequests").where("to","==",me.uid).where("status","==","pending").onSnapshot(async s=>{const rows=await Promise.all(s.docs.map(async d=>{const r=d.data(),u=await db.collection("users").doc(r.from).get();return '<div class="person-row">'+(u.exists?avatar(u.data().photoURL,u.data().displayName,u.data().gender):"")+'<b>'+esc(r.fromName||"User")+'</b><button class="primary" data-action="accept" data-id="'+d.id+'">Accept</button><button class="secondary" data-action="decline" data-id="'+d.id+'">Decline</button></div>';}));$("#friendRequests").innerHTML=rows.join("")||'<p class="muted">No pending requests.</p>';});}
$("#friendRequests").onclick=async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const ref=db.collection("friendRequests").doc(b.dataset.id),snap=await ref.get(),r=snap.data();if(b.dataset.action==="accept"){const batch=db.batch();batch.set(db.collection("users").doc(me.uid).collection("friends").doc(r.from),{uid:r.from,createdAt:serverTime()});batch.set(db.collection("users").doc(r.from).collection("friends").doc(me.uid),{uid:me.uid,createdAt:serverTime()});batch.update(ref,{status:"accepted"});await batch.commit();await notify(r.from,"friend_accepted",profile.displayName+" accepted your friend request.",profile.displayName);}else await ref.update({status:"declined"});};

let chatPreferences={}, showArchivedChats=false;
const chatPreviewData={};
let chatPreviewStops=[];
function formatChatListTime(value){
  if(!value||typeof value.toDate!=="function")return "";
  const date=value.toDate(),now=new Date();
  const sameDay=date.toDateString()===now.toDateString();
  return sameDay?date.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}):date.toLocaleDateString([], {day:"numeric",month:"short"});
}
function updateTotalUnreadMessages(){
 const total=Object.values(chatPreviewData).reduce((sum,item)=>sum+(Number(item&&item.unread)||0),0);
 const label=total>99?"99+":String(total);
 ["messageBadge","mobileMessageBadge"].forEach(id=>{const el=document.getElementById(id);if(el){el.textContent=total?label:"";el.classList.toggle("is-visible",total>0);}});
}
function chatListPreview(message,friendUid){
  if(!message)return {text:"",time:"",receipt:"",unread:0};
  const mine=message.uid===me.uid;
  const text=message.deletedForEveryone?"This message was deleted":(message.text|| (message.photoData?"📷 Photo":message.voiceNoteId?"🎤 Voice message":"Message"));
  return {
    text:(mine?"You: ":"")+text,
    time:formatChatListTime(message.createdAt),
    receipt:"",
    unread:0
  };
}
function watchChatPreviews(friendIds){
  chatPreviewStops.forEach(stop=>stop());
  chatPreviewStops=[];
  friendIds.forEach(uid=>{
    const ref=db.collection("chats").doc(chatId(me.uid,uid)).collection("messages");
    const stop=ref.orderBy("createdAt","desc").onSnapshot(snapshot=>{
      const docs=snapshot.docs;
      const latest=docs.find(d=>!(Array.isArray(d.data().deletedFor)&&d.data().deletedFor.includes(me.uid)));
      const unread=docs.filter(d=>{
        const m=d.data();
        return m.uid!==me.uid&&m.readBy!==me.uid&&m.deletedForEveryone!==true&&!(Array.isArray(m.deletedFor)&&m.deletedFor.includes(me.uid));
      }).length;
      const preview=latest?chatListPreview(latest.data(),uid):{text:"",time:"",receipt:"",unread:0};
      preview.unread=unread;
      chatPreviewData[uid]=preview;
      updateTotalUnreadMessages();
      const profiles=Object.values(watchChatPreviews.liveProfiles||{});
      if(profiles.length)renderChatContacts(profiles);
    },err=>{console.warn("Chat preview listener failed for "+uid+":",err);showPageDiagnostic("chatsPage",err,"Chat preview permission/listener error");});
    chatPreviewStops.push(stop);
  });
}
let chatHoldTimer=null, chatHeldRow=null, suppressChatContactClick=false;
function chatPrefsRef(){return db.collection("users").doc(me.uid).collection("private").doc("chatSettings");}
async function saveChatPreference(uid,patch){
  const current=chatPreferences[uid]||{};
  chatPreferences[uid]={...current,...patch};
  if(Object.prototype.hasOwnProperty.call(patch,"wallpaper"))persistChatWallpaperLocal(uid,patch.wallpaper);
  await chatPrefsRef().set({[uid]:chatPreferences[uid]},{merge:true});
}
function renderChatContacts(list){
  const query=($("#chatSearch")?.value||"").trim().toLowerCase();
  $("#chatListTitle").textContent=showArchivedChats?"Archived Chats":"Messages";
  $("#chatListSubtitle").textContent=showArchivedChats?"Conversations you have archived":"Your conversations";
  $("#archivedChatsBtn").classList.toggle("active",showArchivedChats);
  $("#archivedChatsBtn").querySelector("small").textContent=showArchivedChats?"Back":"Archive";
  const visible=list.filter(p=>{
    const pref=chatPreferences[p.uid]||{};
    const name=(p.displayName||p.username||"").toLowerCase();
    const username=(p.username||"").toLowerCase();
    return !pref.deleted&&(showArchivedChats?!!pref.archived:!pref.archived)&&(!query||name.includes(query)||username.includes(query));
  }).sort((a,b)=>{
    const ap=chatPreferences[a.uid]?.pinned?1:0,bp=chatPreferences[b.uid]?.pinned?1:0;
    return bp-ap||(a.displayName||a.username||"").localeCompare(b.displayName||b.username||"");
  });
  $("#chatContacts").innerHTML=visible.map(p=>{
    const pref=chatPreferences[p.uid]||{};
    const onlineNow=isUserOnline(p);
    return '<div class="chat-contact-row" data-contact-uid="'+esc(p.uid)+'">'+
      '<button type="button" class="contact" data-uid="'+esc(p.uid)+'">'+
      (p.showOnlineStatus===false?avatar(p.photoURL||p.profilePicture||p.avatar,p.displayName||p.username,p.gender):'<span class="chat-avatar-wrap">'+avatar(p.photoURL||p.profilePicture||p.avatar,p.displayName||p.username,p.gender)+(onlineNow?'<i class="chat-active-dot is-online" aria-label="Active now"></i>':"")+'</span>')+
      '<span class="contact-copy"><b>'+verifiedName(p.uid,p.displayName||p.username,p.verified)+'</b>'+
      '<small class="chat-presence-text '+(friendPresenceText(p).online?'is-online':'is-offline')+'">'+esc(friendPresenceText(p).text)+'</small>'+
      (chatPreviewData[p.uid]&&chatPreviewData[p.uid].text?'<small class="chat-last-preview '+(chatPreviewData[p.uid].unread?"has-unread":"")+'">'+esc(chatPreviewData[p.uid].text)+'</small>':'')+
      (chatPreviewData[p.uid]&&chatPreviewData[p.uid].receipt?'<small class="chat-list-receipt">'+esc(chatPreviewData[p.uid].receipt)+'</small>':'')+
      '</span>'+
      (chatPreviewData[p.uid]&&chatPreviewData[p.uid].time?'<small class="chat-list-time">'+esc(chatPreviewData[p.uid].time)+'</small>':'')+
      (chatPreviewData[p.uid]&&chatPreviewData[p.uid].unread?'<span class="chat-unread-count">'+chatPreviewData[p.uid].unread+'</span>':'')+
      (pref.pinned?'<span class="contact-state" title="Pinned">📌</span>':'')+(pref.muted?'<span class="contact-state" title="Muted">🔕</span>':'')+
      '</button><div class="chat-context-menu">'+
      '<div class="chat-context-title">Conversation options</div>'+
      '<button type="button" data-chat-action="open" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">↗</span><span>Open Chat</span></button>'+
      '<button type="button" data-chat-action="pin" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">⌖</span><span>'+(pref.pinned?'Unpin Chat':'Pin Chat')+'</span></button>'+
      '<button type="button" data-chat-action="mute" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">♩</span><span>'+(pref.muted?'Unmute':'Mute')+'</span></button>'+
      '<button type="button" data-chat-action="archive" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">▱</span><span>'+(pref.archived?'Unarchive Chat':'Archive')+'</span></button>'+
      '<button type="button" class="danger" data-chat-action="delete" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">⌫</span><span>Delete Chat</span></button>'+
      '<button type="button" class="danger" data-chat-action="report" data-uid="'+esc(p.uid)+'"><span class="menu-action-icon">⚑</span><span>Report</span></button>'+
      '</div></div>';
  }).join("")||(showArchivedChats?'<div class="chat-empty-state"><span>▱</span><b>No archived chats yet</b><small>Long-press a conversation and choose Archive. It will appear here.</small></div>':'<p class="muted chat-empty">No conversations found.</p>');
}
function watchFriends(){
 if(stopFriends)stopFriends();
 if(watchFriends.presenceStops)watchFriends.presenceStops.forEach(unsub=>unsub());
 watchFriends.presenceStops=[];
 stopFriends=db.collection("users").doc(me.uid).collection("friends").onSnapshot(async snapshot=>{
  const friendIds=[...new Set(snapshot.docs.map(doc=>doc.id).filter(uid=>uid&&uid!==me.uid))];
  const userDocs=await Promise.all(friendIds.map(uid=>db.collection("users").doc(uid).get()));
  const friends=userDocs.filter(doc=>doc.exists&&doc.id!==me.uid).map(doc=>({...doc.data(),uid:doc.id}));
  const liveProfiles=Object.fromEntries(friends.map(friend=>[friend.uid,friend]));
  const renderFriends=()=>{
   const heading=$("#friendsHeading");if(heading)heading.textContent="Your friends ("+friends.length+")";
   const list=$("#friendsList");if(list)list.innerHTML=friends.map(friendListCard).join("")||'<p class="muted">No friends yet. Find people to connect.</p>';
  };
  renderFriends();
  try{const prefs=await chatPrefsRef().get();chatPreferences=prefs.exists?prefs.data():{};}catch(error){console.warn("Chat preferences could not load:",error);}
  watchChatPreviews(friendIds);watchChatPreviews.liveProfiles=liveProfiles;
  const renderMessages=()=>renderChatContacts(friendIds.map(uid=>liveProfiles[uid]).filter(Boolean));
  renderMessages();
  friendIds.forEach(uid=>{
   const unsubscribe=db.collection("users").doc(uid).onSnapshot(userSnapshot=>{
    if(userSnapshot.exists)liveProfiles[uid]={...userSnapshot.data(),uid};else delete liveProfiles[uid];
    const latest=liveProfiles[uid],index=friends.findIndex(friend=>friend.uid===uid);
    if(index>=0&&latest)friends[index]=latest;else if(index>=0&&!latest)friends.splice(index,1);
    renderFriends();renderMessages();
    if(activeFriend&&activeFriend.uid===uid&&userSnapshot.exists){activeFriend=latest;$("#chatAvatar").innerHTML=chatPresenceAvatar(activeFriend);updateChatHeaderStatus();if(stopMessages)watchMessages();}
   },error=>console.warn("Friend presence listener failed:",error));
   watchFriends.presenceStops.push(unsubscribe);
  });
  if(window.connectFriendsStatusClock)clearInterval(window.connectFriendsStatusClock);
  window.connectFriendsStatusClock=setInterval(()=>{renderFriends();renderMessages();},60000);
  if(stopNotifications)watchNotifications();
 },error=>console.error("Friends list could not load:",error));
}
async function markChatMessagesRead(uid){
  const ref=db.collection("chats").doc(chatId(me.uid,uid)).collection("messages");
  const snap=await ref.get();
  const unread=snap.docs.filter(d=>{const m=d.data();return m.uid!==me.uid&&m.readBy!==me.uid&&m.deletedForEveryone!==true&&!(Array.isArray(m.deletedFor)&&m.deletedFor.includes(me.uid));});
  for(let i=0;i<unread.length;i+=450){
    const batch=db.batch();
    unread.slice(i,i+450).forEach(d=>batch.update(d.ref,{readBy:me.uid,readAt:serverTime()}));
    await batch.commit();
  }
}
async function openFriendChat(uid){
  closeMessageActions();
  try{
    if(chatPreviewData[uid]){
      chatPreviewData[uid].unread=0;
      updateTotalUnreadMessages();
      const friends=Object.values(watchChatPreviews.liveProfiles||{});
      if(friends.length)renderChatContacts(friends);
    }
    const s=await db.collection("users").doc(uid).get();
    if(!s.exists){connectToast("Friend profile not found.");return;}
    await loadChatWallpaperPreference(uid);
    await saveChatPreference(uid,{deleted:false,archived:false});
    stopTypingWatch();
    activeFriend={...s.data(),uid};
    $("#chatAvatar").innerHTML=chatPresenceAvatar(activeFriend);
    $("#chatName").innerHTML=verifiedName(activeFriend.uid,activeFriend.displayName||activeFriend.username,activeFriend.verified===true);
    updateChatHeaderStatus();
    $("#typingIndicator").classList.add("hidden");
    chatRequestReviewOpen=false;applyChatWallpaper();updateChatAccessState();
    setPage("chats");
    show($("#chatFriendsView"),false);
    show($("#chatConversationView"),true);
    await db.collection("chats").doc(chatId(me.uid,uid)).set({members:[me.uid,uid]},{merge:true});
    await markChatMessagesRead(uid);
    watchMessages();
    watchTyping();
  }catch(err){connectToast("Could not open chat: "+err.message);}
}
$("#friendsList").onclick=e=>{
  const b=e.target.closest("button[data-uid]");
  if(b)openFriendChat(b.dataset.uid);
};
$("#chatContacts").addEventListener("pointerdown",e=>{
  const row=e.target.closest(".chat-contact-row");
  if(!row||e.target.closest(".chat-context-menu"))return;
  chatHeldRow=row;
  if(chatHoldTimer)clearTimeout(chatHoldTimer);
  chatHoldTimer=setTimeout(()=>{
    if(!chatHeldRow)return;
    $("#chatContacts").querySelectorAll(".context-menu-open").forEach(x=>x.classList.remove("context-menu-open"));
    chatHeldRow.classList.add("context-menu-open");
    suppressChatContactClick=true;
    if(navigator.vibrate)navigator.vibrate(25);
  },500);
});
function cancelChatHold(){if(chatHoldTimer){clearTimeout(chatHoldTimer);chatHoldTimer=null;}chatHeldRow=null;}
["pointerup","pointercancel","pointerleave"].forEach(type=>$("#chatContacts").addEventListener(type,cancelChatHold));
$("#chatContacts").addEventListener("contextmenu",e=>{
  const row=e.target.closest(".chat-contact-row");if(!row)return;
  e.preventDefault();
  $("#chatContacts").querySelectorAll(".context-menu-open").forEach(x=>x.classList.remove("context-menu-open"));
  row.classList.add("context-menu-open");
});
$("#chatContacts").addEventListener("click",async e=>{
  const action=e.target.closest("[data-chat-action]");
  if(action){
    suppressChatContactClick=false;
    e.stopPropagation();
    const uid=action.dataset.uid,kind=action.dataset.chatAction;
    try{
      if(kind==="open"){await openFriendChat(uid);return;}
      if(kind==="pin"||kind==="mute"){
        const pref=chatPreferences[uid]||{};
        const key=kind==="pin"?"pinned":"muted";
        await saveChatPreference(uid,{[key]:!pref[key]});
      }else if(kind==="archive"){
        const pref=chatPreferences[uid]||{};
        await saveChatPreference(uid,{archived:!pref.archived});
      }else if(kind==="delete"){
        if(!confirm("Delete this chat from your conversations? The other person will keep their messages."))return;
        const chatRef=db.collection("chats").doc(chatId(me.uid,uid));
        await chatRef.set({members:[me.uid,uid]},{merge:true});
        await chatRef.collection("hidden").doc(me.uid).set({deletedAt:serverTime()});
        await saveChatPreference(uid,{deleted:true});
      }else if(kind==="report"){
        const details=prompt("Tell us why you are reporting this account (at least 5 characters):");
        if(!details||details.trim().length<5)return;
        await db.collection("reports").add({uid:me.uid,category:"Account",target:uid,details:details.trim().slice(0,1500),status:"open",createdAt:serverTime()});
        connectToast("Report submitted privately to the admin team.");
      }
      const friends=await db.collection("users").doc(me.uid).collection("friends").get();
      const users=await Promise.all(friends.docs.map(d=>db.collection("users").doc(d.id).get()));
      renderChatContacts(users.filter(x=>x.exists).map(x=>({...x.data(),uid:x.id})));
    }catch(err){connectToast("Could not update this conversation: "+err.message);}
    return;
  }
  const contact=e.target.closest("button.contact[data-uid]");
  if(contact){if(suppressChatContactClick){suppressChatContactClick=false;return;}openFriendChat(contact.dataset.uid);}
});
$("#chatSearch").addEventListener("input",async()=>{
  const friends=await db.collection("users").doc(me.uid).collection("friends").get();
  const users=await Promise.all(friends.docs.map(d=>db.collection("users").doc(d.id).get()));
  renderChatContacts(users.filter(x=>x.exists).map(x=>({...x.data(),uid:x.id})));
});
$("#archivedChatsBtn").onclick=async()=>{showArchivedChats=!showArchivedChats;$("#chatSearch").value="";$("#chatSearch").placeholder=showArchivedChats?"Search archived chats":"Search chats";try{const friends=await db.collection("users").doc(me.uid).collection("friends").get();const users=await Promise.all(friends.docs.map(d=>db.collection("users").doc(d.id).get()));renderChatContacts(users.filter(x=>x.exists).map(x=>({...x.data(),uid:x.id})));}catch(err){connectToast("Could not load archived chats: "+err.message);}};
$("#chatCameraBtn").onclick=()=>$("#storyImage").click();
$("#newChatBtn").onclick=()=>{setPage("search");$("#userSearch").focus();};

$("#backToChatFriends").onclick=()=>{
  stopTypingWatch();

  if(stopMessages){
    stopMessages();
    stopMessages=null;
  }

  activeFriend=null;
  show($("#chatConversationView"),false);
  show($("#chatFriendsView"),true);
  $("#chatName").textContent="Choose a friend";
  $("#chatStatus").textContent="";
  $("#typingIndicator").classList.add("hidden");
  $("#messages").innerHTML="";
};
function stopTypingWatch(){if(stopTyping){stopTyping();stopTyping=null;}if(typingHideTimer){clearTimeout(typingHideTimer);typingHideTimer=null;}const indicator=$("#typingIndicator");if(indicator)indicator.classList.add("hidden");}
function watchTyping(){stopTypingWatch();if(!activeFriend)return;const ref=db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("typing").doc(activeFriend.uid);stopTyping=ref.onSnapshot(s=>{const data=s.exists?s.data():null;const fresh=data&&data.isTyping&&data.updatedAt&&Date.now()-data.updatedAt.toMillis()<7000;const indicator=$("#typingIndicator");if(fresh){indicator.classList.remove("hidden");if(typingHideTimer)clearTimeout(typingHideTimer);typingHideTimer=setTimeout(()=>indicator.classList.add("hidden"),7000);}else indicator.classList.add("hidden");},err=>console.warn("Typing listener error:",err));}
async function setMyTyping(isTyping){if(!activeFriend||!me)return;try{await db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("typing").doc(me.uid).set({uid:me.uid,isTyping,updatedAt:serverTime()},{merge:true});}catch(err){console.warn("Could not update typing status:",err);}}
const VOICE_NOTES_API="https://polished-haze-40d5.williamsjenifermary.workers.dev";
let voiceRecorder=null,voiceStream=null,voiceChunks=[],voiceStartedAt=0,voiceAudioUrls=new Map(),voiceTimerInterval=null;
let pendingVoiceBlob=null,pendingVoiceDuration=0,pendingVoiceUrl="",voiceSending=false;
function renderVoiceWave(target,animated=false){
  if(!target)return;
  target.innerHTML=Array.from({length:32},(_,i)=>'<span style="--wave-height:'+([8,14,21,11,25,16,9,19][i%8])+'px"></span>').join("");
  target.classList.toggle("voice-wave-live",!!animated);
}
function clearVoicePreview(){
  const player=$("#voicePreviewAudio");
  if(player){player.pause();player.removeAttribute("src");player.load();}
  if(pendingVoiceUrl){URL.revokeObjectURL(pendingVoiceUrl);pendingVoiceUrl="";}
  const play=$("#voicePreviewPlay");if(play){play.textContent="▶";play.setAttribute("aria-label","Play voice note");}
  pendingVoiceBlob=null;pendingVoiceDuration=0;
  updateChatComposerButton();
  const preview=$("#voiceRecordingPreview");
  if(preview)preview.classList.add("hidden");
  const form=$("#messageForm");
  if(form){form.classList.remove("has-voice-preview");}
}
async function sendPendingVoiceNote(){
  if(!pendingVoiceBlob||voiceSending||!activeFriend)return;
  if(isChatBlocked()){connectToast('You blocked this person. Unblock them to send messages.');return;}
  voiceSending=true;
  const btn=$("#voiceNoteBtn");
  const mic=$("#voiceNoteBtn");
  if(btn)btn.disabled=true;
  if(mic)mic.disabled=true;
  $("#voiceNoteStatus").textContent="Sending voice note…";
  try{
    const id=chatId(me.uid,activeFriend.uid);
    const token=await auth.currentUser.getIdToken();
    const response=await fetch(VOICE_NOTES_API+"/upload",{
      method:"POST",
      headers:{"Authorization":"Bearer "+token,"Content-Type":pendingVoiceBlob.type||"audio/webm","X-Chat-Id":id,"X-Duration-Seconds":String(pendingVoiceDuration)},
      body:pendingVoiceBlob
    });
    const result=await response.json();
    if(!response.ok||!result.success)throw new Error(result.error||"Could not upload voice note.");
    const friendUid=activeFriend.uid;
    await db.collection("chats").doc(id).collection("messages").add({
      uid:me.uid,displayName:profile.displayName,voiceNoteId:result.id,
      voiceMimeType:pendingVoiceBlob.type||"audio/webm",voiceDurationSeconds:pendingVoiceDuration,createdAt:serverTime()
    });
    notify(friendUid,"message","Sent you a voice message.",profile.displayName).catch(err=>console.warn("Message notification failed:",err));
    db.collection("chats").doc(id).set({members:[me.uid,friendUid],updatedAt:serverTime()},{merge:true}).catch(err=>console.warn("Chat metadata update failed:",err));
    clearVoicePreview();
    $("#voiceNoteStatus").textContent="Voice note sent.";
  }catch(err){
    $("#voiceNoteStatus").textContent=err.message||"Could not send voice note.";
  }finally{
    voiceSending=false;
    if(btn)btn.disabled=false;
    if(mic)mic.disabled=false;
  }
}
async function startVoiceRecording(){
  if(!activeFriend){connectToast("Choose a friend first.");return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){connectToast("Voice recording is not supported by this browser.");return;}
  clearVoicePreview();
  try{
    voiceStream=await navigator.mediaDevices.getUserMedia({audio:true});
    const formats=["audio/webm;codecs=opus","audio/webm","audio/mp4"];
    const mimeType=formats.find(type=>MediaRecorder.isTypeSupported(type))||"";
    voiceRecorder=new MediaRecorder(voiceStream,mimeType?{mimeType}:{});
    voiceChunks=[];
    voiceStartedAt=Date.now();
    voiceRecorder.ondataavailable=e=>{if(e.data&&e.data.size)voiceChunks.push(e.data);};
    voiceRecorder.onstop=()=>{
      if(voiceTimerInterval){clearInterval(voiceTimerInterval);voiceTimerInterval=null;}
      $("#messageForm").classList.remove("is-recording");
      const duration=Math.max(1,Math.ceil((Date.now()-voiceStartedAt)/1000));
      voiceStream?.getTracks().forEach(track=>track.stop());voiceStream=null;
      const blob=new Blob(voiceChunks,{type:voiceRecorder.mimeType||"audio/webm"});
      const mic=$("#voiceNoteBtn");
      mic.textContent="🎙";mic.setAttribute("aria-label","Record voice note");mic.title="Record voice note";
      if(!blob.size){$("#voiceNoteStatus").textContent="No audio was recorded. Please try again.";return;}
      if(blob.size>1500000){$("#voiceNoteStatus").textContent="This recording is too large. Please record a shorter voice note.";return;}
      if(duration>120){$("#voiceNoteStatus").textContent="Voice notes can be up to 2 minutes long.";return;}
      pendingVoiceBlob=blob;pendingVoiceDuration=duration;
      if(pendingVoiceUrl)URL.revokeObjectURL(pendingVoiceUrl);
      pendingVoiceUrl=URL.createObjectURL(blob);
      const player=$("#voicePreviewAudio");
      player.pause();player.src=pendingVoiceUrl;player.load();
      const play=$("#voicePreviewPlay");play.textContent="▶";play.setAttribute("aria-label","Play voice note");
      const preview=$("#voiceRecordingPreview");
      preview.classList.remove("hidden");
      preview.querySelector("#voicePreviewDuration").textContent=duration+" sec";
      renderVoiceWave($("#voicePreviewWave"),false);
      $("#voiceNoteBtn").innerHTML="<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"9\" y=\"2.5\" width=\"6\" height=\"12\" rx=\"3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>";
       $("#voiceNoteBtn").setAttribute("aria-label","Record voice note");
       $("#voiceNoteBtn").title="Record voice note";
       $("#messageForm").classList.add("has-voice-preview");
      updateChatComposerButton();
      $("#voiceNoteStatus").textContent="Voice note ready. Tap Send to send it.";
      voiceRecorder=null;voiceChunks=[];
    };
    voiceRecorder.start();
    $("#messageForm").classList.add("is-recording");
    $("#voiceNoteBtn").textContent="■";
    $("#voiceNoteBtn").setAttribute("aria-label","Stop recording");
    $("#voiceNoteBtn").title="Stop recording";
    const updateVoiceTimer=()=>{
      const seconds=Math.floor((Date.now()-voiceStartedAt)/1000);
      const mm=String(Math.floor(seconds/60)).padStart(2,"0"),ss=String(seconds%60).padStart(2,"0");
      $("#voiceNoteStatus").textContent="● Recording  "+mm+":"+ss+"  ·  Tap ■ to finish";
    };
    renderVoiceWave($("#voiceLiveWave"),true);
    updateVoiceTimer();voiceTimerInterval=setInterval(updateVoiceTimer,250);
  }catch(err){
    if(voiceTimerInterval){clearInterval(voiceTimerInterval);voiceTimerInterval=null;}
    $("#messageForm").classList.remove("is-recording");
    voiceStream?.getTracks().forEach(track=>track.stop());voiceStream=null;
    connectToast("Could not start recording. Check microphone permission and try again.");
  }
}
function updateChatComposerButton(){
  const button=$("#voiceNoteBtn"),field=$("#msgInput"),form=$("#messageForm");
  if(!button)return;
  const recording=!!(voiceRecorder&&voiceRecorder.state==="recording");
  const shouldSend=!!(pendingVoiceBlob||pendingChatPhotoData||(field&&field.value.trim()));
  if(recording){
    button.textContent="■";
    button.setAttribute("aria-label","Stop recording");
    button.title="Stop recording";
  }else if(shouldSend){
    button.textContent="➤";
    button.setAttribute("aria-label","Send message");
    button.title="Send message";
  }else{
    button.textContent="🎤";
    button.setAttribute("aria-label","Record voice note");
    button.title="Record voice note";
  }
  if(form)form.classList.toggle("has-voice-preview",!!pendingVoiceBlob);
}
$("#voiceNoteBtn").onclick=()=>{
  if(voiceRecorder&&voiceRecorder.state==="recording"){voiceRecorder.stop();return;}
  const field=$("#msgInput");
  if(pendingVoiceBlob||pendingChatPhotoData||(field&&field.value.trim())){
    $("#messageForm").requestSubmit();
    return;
  }
  startVoiceRecording();
};
$("#voicePreviewDelete").onclick=()=>{clearVoicePreview();$("#voiceNoteStatus").textContent="Voice note discarded.";};
$("#voicePreviewPlay").onclick=async()=>{
  const player=$("#voicePreviewAudio");
  if(!pendingVoiceBlob||!player)return;
  try{
    if(player.paused){
      await player.play();
      $("#voicePreviewPlay").textContent="Ⅱ";
      $("#voicePreviewPlay").setAttribute("aria-label","Pause voice note");
    }else{
      player.pause();
      $("#voicePreviewPlay").textContent="▶";
      $("#voicePreviewPlay").setAttribute("aria-label","Play voice note");
    }
  }catch(err){
    $("#voiceNoteStatus").textContent="Could not play this recording. Please try recording again.";
    console.warn("Voice preview playback failed:",err);
  }
};
$("#voicePreviewAudio").onended=()=>{
  $("#voicePreviewPlay").textContent="▶";
  $("#voicePreviewPlay").setAttribute("aria-label","Play voice note");
};
$("#voicePreviewAudio").onpause=()=>{
  const player=$("#voicePreviewAudio");
  if(player&&player.currentTime<player.duration){
    $("#voicePreviewPlay").textContent="▶";
    $("#voicePreviewPlay").setAttribute("aria-label","Play voice note");
  }
};
let pendingChatPhotoData="",pendingChatPhotoUrl="";
function clearChatPhotoPreview(){
  pendingChatPhotoData="";
  if(pendingChatPhotoUrl){URL.revokeObjectURL(pendingChatPhotoUrl);pendingChatPhotoUrl="";}
  const preview=$("#chatPhotoPreview");if(preview)preview.classList.add("hidden");
  const img=$("#chatPhotoPreviewImage");if(img)img.removeAttribute("src");
  const picker=$("#chatPhotoInput");if(picker)picker.value="";
}
function compressChatPhoto(file){
  return new Promise((resolve,reject)=>{
    if(!file||!file.type.startsWith("image/")){reject(new Error("Choose an image file."));return;}
    if(file.size>15*1024*1024){reject(new Error("Choose a photo smaller than 15 MB."));return;}
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      try{
        const maxSide=1440,scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
        let quality=.82,data=canvas.toDataURL("image/jpeg",quality);
        while((data.length-data.indexOf(",")-1)*.75>560000&&quality>.48){quality-=.08;data=canvas.toDataURL("image/jpeg",quality);}
        if((data.length-data.indexOf(",")-1)*.75>650000){
          const smaller=document.createElement("canvas");smaller.width=Math.round(canvas.width*.78);smaller.height=Math.round(canvas.height*.78);
          smaller.getContext("2d").drawImage(canvas,0,0,smaller.width,smaller.height);
          data=smaller.toDataURL("image/jpeg",.55);
        }
        if((data.length-data.indexOf(",")-1)*.75>700000)throw new Error("This photo is too large to send. Choose a smaller picture.");
        URL.revokeObjectURL(url);resolve(data);
      }catch(err){URL.revokeObjectURL(url);reject(err);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("This photo could not be opened. Try another image."));};
    img.src=url;
  });
}
$("#messageAttachBtn").onclick=()=>$("#chatPhotoInput").click();
$("#chatPhotoInput").addEventListener("change",async e=>{
  const file=e.target.files?.[0];if(!file)return;
  const status=$("#chatPhotoStatus");status.textContent="Preparing photo…";
  try{
    pendingChatPhotoData=await compressChatPhoto(file);
    if(pendingChatPhotoUrl)URL.revokeObjectURL(pendingChatPhotoUrl);
    pendingChatPhotoUrl=URL.createObjectURL(file);
    $("#chatPhotoPreviewImage").src=pendingChatPhotoUrl;
    $("#chatPhotoPreview").classList.remove("hidden");
    updateChatComposerButton();
    status.textContent="Photo ready to send";
  }catch(err){clearChatPhotoPreview();status.textContent=err.message||"Could not prepare this photo.";}
});
$("#chatPhotoRemove").onclick=()=>{clearChatPhotoPreview();updateChatComposerButton();$("#chatPhotoStatus").textContent="";};
async function sendChatPhoto(){
  if(!activeFriend||!pendingChatPhotoData)return;
  if(isChatBlocked()){connectToast('You blocked this person. Unblock them to send messages.');return;}
  const send=$("#voiceNoteBtn");send.disabled=true;
  const caption=$("#msgInput").value.trim(),photo=pendingChatPhotoData,id=chatId(me.uid,activeFriend.uid);
  try{
    const friendUid=activeFriend.uid;
    await db.collection("chats").doc(id).collection("messages").add({uid:me.uid,displayName:profile.displayName,text:caption,photoData:photo,photoMimeType:"image/jpeg",createdAt:serverTime()});
    notify(friendUid,"message",caption||"Sent you a photo.",profile.displayName).catch(err=>console.warn("Message notification failed:",err));
    db.collection("chats").doc(id).set({members:[me.uid,friendUid],updatedAt:serverTime()},{merge:true}).catch(err=>console.warn("Chat metadata update failed:",err));
    clearChatPhotoPreview();$("#msgInput").value="";resizeChatMessageInput();updateChatComposerButton();$("#chatPhotoStatus").textContent="Photo sent.";
  }catch(err){connectToast("Photo failed to send: "+err.message);}
  finally{send.disabled=false;}
}
$("#chatPhotoViewerClose").onclick=()=>$("#chatPhotoViewer").classList.add("hidden");
$("#chatPhotoViewer").addEventListener("click",e=>{if(e.target.id==="chatPhotoViewer")$("#chatPhotoViewer").classList.add("hidden");});
function showChatPhotoAt(index){
  const photos=[...$("#messages").querySelectorAll("[data-chat-photo-view]")];
  if(!photos.length)return;
  chatPhotoViewerIndex=(index+photos.length)%photos.length;
  const image=photos[chatPhotoViewerIndex];
  $("#chatPhotoViewerImage").src=image.dataset.photoSrc;
  $("#chatPhotoViewerCount").textContent=(chatPhotoViewerIndex+1)+" / "+photos.length;
  $("#chatPhotoViewerPrev").disabled=photos.length<2;$("#chatPhotoViewerNext").disabled=photos.length<2;
}
let chatPhotoViewerIndex=0,chatPhotoSwipeStart=0;
$("#chatPhotoViewerPrev").onclick=()=>showChatPhotoAt(chatPhotoViewerIndex-1);
$("#chatPhotoViewerNext").onclick=()=>showChatPhotoAt(chatPhotoViewerIndex+1);
$("#chatPhotoViewerImage").addEventListener("touchstart",e=>{chatPhotoSwipeStart=e.changedTouches[0].clientX;},{passive:true});
$("#chatPhotoViewerImage").addEventListener("touchend",e=>{const delta=e.changedTouches[0].clientX-chatPhotoSwipeStart;if(Math.abs(delta)>55)showChatPhotoAt(chatPhotoViewerIndex+(delta<0?1:-1));},{passive:true});
$("#chatPhotoViewerDownload").onclick=()=>{
  const src=$("#chatPhotoViewerImage").src;if(!src)return;
  const link=document.createElement("a");link.href=src;link.download="connect-chat-photo.jpg";document.body.appendChild(link);link.click();link.remove();
};
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#chatPhotoViewer")?.classList.add("hidden");if(!$("#chatPhotoViewer")?.classList.contains("hidden")){if(e.key==="ArrowRight")showChatPhotoAt(chatPhotoViewerIndex+1);if(e.key==="ArrowLeft")showChatPhotoAt(chatPhotoViewerIndex-1);}});
async function loadVoiceAudio(player){
  const id=player.dataset.voiceId;
  if(!id||player.dataset.loading==="1")return;
  const card=player.closest(".voice-note-message");
  const play=card?.querySelector("[data-voice-play]");
  const current=card?.querySelector(".voice-current-time");
  const total=card?.querySelector(".voice-total-time");
  const progress=card?.querySelector(".voice-note-progress");
  const formatTime=value=>{const n=Math.max(0,Math.floor(Number(value)||0));return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");};
  if(!player.dataset.uiBound){
    player.dataset.uiBound="1";
    player.addEventListener("loadedmetadata",()=>{if(total)total.textContent=formatTime(player.duration);});
    player.addEventListener("timeupdate",()=>{
      if(current)current.textContent=formatTime(player.currentTime);
      if(progress)progress.style.width=(player.duration?Math.min(100,player.currentTime/player.duration*100):0)+"%";
    });
    player.addEventListener("play",()=>{document.querySelectorAll("#messages audio.voice-note-player").forEach(other=>{if(other!==player&&!other.paused)other.pause();});if(play){play.textContent="Ⅱ";play.setAttribute("aria-label","Pause voice note");}});
    player.addEventListener("pause",()=>{if(play){play.textContent="▶";play.setAttribute("aria-label","Play voice note");}});
    player.addEventListener("ended",()=>{if(play)play.textContent="▶";if(progress)progress.style.width="0%";if(current)current.textContent="0:00";});
  }
  if(voiceAudioUrls.has(id)){player.src=voiceAudioUrls.get(id);player.load();return;}
  player.dataset.loading="1";
  if(play)play.disabled=true;
  try{
    const token=await auth.currentUser.getIdToken();
    const response=await fetch(VOICE_NOTES_API+"/listen?id="+encodeURIComponent(id),{headers:{Authorization:"Bearer "+token}});
    if(!response.ok){
      let detail="";
      try{const data=await response.json();detail=data.error||"";}catch{}
      throw new Error("Voice note request failed ("+response.status+")"+(detail?": "+detail:""));
    }
    const blob=await response.blob();
    if(!blob.size)throw new Error("The server returned an empty audio file.");
    if(!blob.type.startsWith("audio/"))throw new Error("The server returned a non-audio file ("+(blob.type||"unknown type")+", "+blob.size+" bytes).");
    const audioUrl=URL.createObjectURL(blob);
    voiceAudioUrls.set(id,audioUrl);
    player.src=audioUrl;
    player.load();
    player.dataset.loading="0";
    if(play)play.disabled=false;
  }catch(err){
    player.dataset.loading="0";
    if(play){play.disabled=false;play.title=err.message||"Voice note could not be loaded.";}
    console.warn("Voice note could not be loaded:",err);
  }
}
document.addEventListener("click",e=>{if(e.target.closest("#messageForm [data-open-own-profile]"))setPage("profile");});
function resizeChatMessageInput(){
  const field=$("#msgInput");
  if(!field)return;
  field.style.height="auto";
  field.style.height=Math.min(field.scrollHeight,120)+"px";
}
$("#msgInput").addEventListener("input",()=>{
  resizeChatMessageInput();
  updateChatComposerButton();
  if(!activeFriend)return;setMyTyping(true);if(typingTimer)clearTimeout(typingTimer);typingTimer=setTimeout(()=>setMyTyping(false),2500);
});
$("#msgInput").addEventListener("blur",()=>{if(typingTimer)clearTimeout(typingTimer);setMyTyping(false);});
resizeChatMessageInput();
updateChatComposerButton();
 async function watchMessages(){
  if(stopMessages)stopMessages();
  if(!activeFriend)return;
  const id=chatId(me.uid,activeFriend.uid);
  let cutoff=0;
  try{
    const hidden=await db.collection("chats").doc(id).collection("hidden").doc(me.uid).get();
    if(hidden.exists&&hidden.data().deletedAt)cutoff=hidden.data().deletedAt.toMillis();
  }catch(err){console.warn("Could not load chat visibility:",err);}
  if(!activeFriend)return;
  stopMessages=db.collection("chats").doc(id).collection("messages").where("createdAt",">",firebase.firestore.Timestamp.fromMillis(cutoff)).orderBy("createdAt","asc").limit(100).onSnapshot(s=>{
    const visible=s.docs;
    const pref=chatPreferences[activeFriend.uid]||{};
    if(pref.blocked===true){
      $("#messages").innerHTML='<div class="chat-access-notice"><b>You blocked this person</b><p>Chat is disabled. Unblock them from the ⋮ menu to continue.</p></div>';
      updateChatAccessState();
      return;
    }
    const restricted=pref.restricted===true;
    const pendingRequests=restricted?visible.filter(d=>{const m=d.data();return m.uid!==me.uid&&m.deletedForEveryone!==true&&!(Array.isArray(m.deletedFor)&&m.deletedFor.includes(me.uid));}):[];
    const unread=(restricted?[]:visible).filter(d=>{
      const m=d.data();
      return m.uid!==me.uid&&m.readBy!==me.uid&&m.deletedForEveryone!==true;
    },err=>{console.warn('Messages listener unavailable:',err);if(isOfflineError(err))connectToast('You are offline. Please check your connection and try again.',{retry:()=>watchMessages(),error:err});});

    unread.forEach(d=>d.ref.update({readBy:me.uid,readAt:serverTime()}).catch(err=>console.warn("Could not mark message as read:",err)));
    const lastOwnMessage=[...visible].reverse().find(d=>{const m=d.data();return m.uid===me.uid&&!(Array.isArray(m.deletedFor)&&m.deletedFor.includes(me.uid));});
    const renderDocs=restricted&&!chatRequestReviewOpen?visible.filter(d=>d.data().uid===me.uid):visible;
    const requestBanner=restricted?'<div class="chat-request-notice"><b>Message request</b><p>'+pendingRequests.length+' message(s) from this person are in your requests.</p><button type="button" data-chat-request-action="review">Review messages</button><button type="button" data-chat-request-action="accept">Accept chat</button></div>':'';
    $("#messages").innerHTML=requestBanner+renderDocs.map(d=>{
      const m=d.data(),mine=m.uid===me.uid;
      const voice=m.voiceNoteId&&m.deletedForEveryone!==true?'<div class="voice-note-message '+(mine?'voice-note-sent':'voice-note-received')+'"><div class="voice-note-card"><button type="button" class="voice-play-btn" data-voice-play aria-label="Play voice note">▶</button><div class="voice-note-track"><div class="voice-wave"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div><div class="voice-note-progress"></div><div class="voice-note-times"><span class="voice-current-time">0:00</span><span class="voice-total-time">'+Number(m.voiceDurationSeconds||0)+' sec</span></div></div></div><audio class="voice-note-player" preload="none" data-voice-id="'+esc(m.voiceNoteId)+'"></audio></div>':'';
      if(Array.isArray(m.deletedFor)&&m.deletedFor.includes(me.uid))return '';
      const selected=selectedMessageIds.has(d.id);
      const selector=selectionMode?'<button type="button" class="message-select-toggle '+(selected?'is-selected':'')+'" data-select-message="' +esc(d.id)+'" aria-label="' +(selected?'Deselect message':'Select message')+'">' +(selected?'✓':'')+'</button>':'';
      const deleted=m.deletedForEveryone===true;
      const hasPhoto=typeof m.photoData==="string"&&m.photoData.startsWith("data:image/");
      const actions=(!selectionMode&&(m.text||hasPhoto||m.voiceNoteId)&&!deleted)?'<div class="message-actions" role="group" aria-label="Message actions">'+(m.text?'<button type="button" data-message-action="copy">Copy</button>':'')+'<button type="button" data-message-action="select">Select</button><button type="button" data-message-action="me">Delete for me</button>'+(mine?'<button type="button" data-message-action="everyone">Delete for everyone</button>':'')+'</div>':'';
      const messageText=deleted?'<span class="deleted-message-label">This message was deleted</span>':(m.type==="storyReply"?"":(m.text?esc(m.text):''));
      const storyReply=m.type==="storyReply"&&!deleted?'<button type="button" class="story-reply-chat-card" data-story-reply-open="'+esc(m.storyId||"")+'"><img src="'+esc(m.storyThumbnail||"")+'" alt="Story preview"><span><b>Replied to story</b><small>'+esc(m.storyOwnerName||"Story")+'</small>'+(m.text?'<em>'+esc(m.text)+'</em>':'')+'</span></button>':'';
      const photo=hasPhoto&&!deleted?'<img class="chat-photo-thumb" data-chat-photo-view data-photo-src="'+esc(m.photoData)+'" src="'+esc(m.photoData)+'" alt="Shared photo" loading="lazy" />':'';
      let status='';
      if(lastOwnMessage&&lastOwnMessage.id===d.id){
        if(m.readBy===activeFriend.uid)status='<div class="last-message-status is-read" aria-label="Read by '+esc(activeFriend.displayName||activeFriend.username||"friend")+'">'+(activeFriend.photoURL?'<img src="'+esc(activeFriend.photoURL)+'" alt="Read" title="Read">':'<span class="composer-avatar-fallback">'+esc(initials(activeFriend.displayName||activeFriend.username||"Friend"))+'</span>')+'</div>';
        else status='<div class="last-message-status">'+(isUserOnline(activeFriend)?'Delivered':'Sent')+'</div>';
      }
      return '<div class="message-row '+(mine?'mine':'')+' '+(selected?'is-selected':'')+'" data-message-id="' +esc(d.id)+'">'+(mine?'<div class="message-stack"><div class="bubble mine">'+photo+storyReply+messageText+voice+actions+'</div>'+status+'</div>':'<div class="bubble">'+photo+storyReply+messageText+voice+actions+'</div>')+'</div>';
    }).join("");
    $("#messages").querySelectorAll("audio[data-voice-id]").forEach(loadVoiceAudio);
    applyChatWallpaper();updateChatAccessState();
    updateMessageSelectionBar();
    $("#messages").scrollTop=$("#messages").scrollHeight;
  });
}
let messageHoldTimer=null,messageHoldRow=null;
let messageActionOverlay=null,messageActionHistoryState=false,messageActionTargetId=null;
function closeMessageActions(fromPopState=false){
  const target=messageActionTargetId?document.querySelector('#messages [data-message-id="'+CSS.escape(messageActionTargetId)+'"]'):null;
  target?.querySelector(".bubble")?.classList.remove("message-actions-open");
  target?.classList.remove("message-action-focused");
  if(messageActionOverlay){messageActionOverlay.remove();messageActionOverlay=null;}
  messageActionTargetId=null;
  if(messageActionHistoryState&&!fromPopState){
    messageActionHistoryState=false;
    if(history.state&&history.state.connectSocialMessageMenu)history.back();
  }else if(fromPopState){messageActionHistoryState=false;}
}
function openMessageActions(row){
  if(!row||selectionMode)return;
  closeMessageActions();
  const bubble=row.querySelector(".bubble");
  const actions=bubble?.querySelector(".message-actions");
  if(!bubble||!actions||!bubble.querySelector("[data-message-action]"))return;
  messageActionTargetId=row.dataset.messageId;
  const previewSource=bubble.cloneNode(true);
  previewSource.querySelectorAll(".message-actions,.voice-note-message,.chat-photo-thumb").forEach(node=>node.remove());
  const preview=(previewSource.textContent||"").trim().slice(0,140)||"Message";
  const actionButtons=[...actions.querySelectorAll("[data-message-action]")].map(button=>{
    const kind=button.dataset.messageAction;
    const label=button.textContent.trim();
    const icon=kind==="copy"?"▢":kind==="select"?"☑":"⌫";
    return '<button type="button" class="message-popup-action" data-message-action="'+kind+'"><span class="message-popup-action-icon" aria-hidden="true">'+icon+'</span><span class="message-popup-action-label">'+label+'</span></button>';
  }).join("");
  messageActionOverlay=document.createElement("div");
  messageActionOverlay.className="message-action-overlay";
  messageActionOverlay.innerHTML='<div class="message-action-popup" role="group" aria-label="Message actions"><div class="message-action-popup-head"><div class="message-action-preview"></div><button type="button" class="message-actions-close" data-message-actions-close aria-label="Close message actions">×</button></div><div class="message-action-popup-actions">'+actionButtons+'</div></div>';
  const popup=messageActionOverlay.querySelector(".message-action-popup");
  popup.querySelector(".message-action-preview").textContent=preview;
  popup.dataset.messageId=messageActionTargetId;
  popup.addEventListener("click",e=>{
    e.preventDefault();
    e.stopPropagation();
    if(e.target.closest("[data-message-actions-close]")){closeMessageActions();return;}
    const action=e.target.closest("[data-message-action]");
    if(action)handleMessageAction(action.dataset.messageAction,popup.dataset.messageId);
  });
  let deliberateOutsidePress=false;
  messageActionOverlay.addEventListener("pointerdown",e=>{
    deliberateOutsidePress=e.target===messageActionOverlay;
  },true);
  messageActionOverlay.addEventListener("touchstart",e=>{
    deliberateOutsidePress=e.target===messageActionOverlay;
  },{capture:true,passive:true});
  messageActionOverlay.addEventListener("click",e=>{
    if(e.target===messageActionOverlay&&deliberateOutsidePress){
      e.preventDefault();
      e.stopPropagation();
      closeMessageActions();
    }
    deliberateOutsidePress=false;
  });
  document.body.appendChild(messageActionOverlay);
  const bubbleRect=bubble.getBoundingClientRect();
  const popupWidth=Math.min(250,window.innerWidth-24);
  const popupHeight=popup.offsetHeight||230;
  const isMine=row.classList.contains("mine");
  let left=isMine?bubbleRect.right-popupWidth:bubbleRect.left;
  left=Math.max(12,Math.min(left,window.innerWidth-popupWidth-12));
  let top=bubbleRect.bottom+8;
  if(top+popupHeight>window.innerHeight-12)top=Math.max(12,bubbleRect.top-popupHeight-8);
  popup.style.left=left+"px";
  popup.style.top=top+"px";
  popup.style.width=popupWidth+"px";
  bubble.classList.add("message-actions-open");
  row.classList.add("message-action-focused");
  if(!messageActionHistoryState){
    history.pushState({connectSocialMessageMenu:true},"","#chat-message-actions");
    messageActionHistoryState=true;
  }
}
window.addEventListener("popstate",()=>{
  if(messageActionOverlay){
    closeMessageActions(true);
    history.pushState({connectSocialChatStay:true},"",location.href);
  }
});
async function handleMessageAction(kind,id){
  closeMessageActions();
  if(!id||!activeFriend)return;
  const row=document.querySelector('#messages [data-message-id="'+CSS.escape(id)+'"]');
  const messageRef=db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("messages").doc(id);
  const snap=await messageRef.get();
  if(!snap.exists)return;
  const message=snap.data();
  if(kind==="copy"){
    const value=String(message.text||"");
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
      else{const field=document.createElement("textarea");field.value=value;field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();}
    }catch(err){connectToast("Could not copy this message. Please try again.");}
    return;
  }
  if(kind==="select"){selectionMode=true;selectedMessageIds.add(id);renderMessageSelectionState();return;}
  if(kind==="me"){
    try{await messageRef.update({deletedFor:firebase.firestore.FieldValue.arrayUnion(me.uid)});}
    catch(err){connectToast("Could not delete this message: "+err.message);}
    return;
  }
  if(kind==="everyone"){
    if(message.uid!==me.uid){connectToast("You can only delete your own message for everyone.");return;}
    if(!confirm("Delete this message for everyone?"))return;
    try{await messageRef.update({deletedForEveryone:true,text:"",photoData:firebase.firestore.FieldValue.delete()});}
    catch(err){connectToast("Could not delete this message for everyone: "+err.message);}
  }
}
// Delegated long-press handling on the persistent chat message container.
let messageHoldPointerId=null;
let messageHoldStartX=0,messageHoldStartY=0,messageHoldTriggered=false;
let suppressMessageClickUntil=0;
const messageContainer=$("#messages");
function clearMessageHoldTimer(){
  if(messageHoldTimer){clearTimeout(messageHoldTimer);messageHoldTimer=null;}
}
function cancelMessageHold(){
  clearMessageHoldTimer();
  messageHoldRow=null;
  messageHoldPointerId=null;
  messageHoldTriggered=false;
}
function beginMessageHold(e){
  if(e.pointerType==="mouse"&&e.button!==0)return;
  const target=e.target instanceof Element?e.target:null;
  const bubble=target?.closest(".message-row .bubble");
  if(!bubble||!messageContainer.contains(bubble)||selectionMode)return;
  if(target.closest("button,a,audio,input,textarea,[contenteditable=true]"))return;
  const row=bubble.closest(".message-row[data-message-id]");
  if(!row||!bubble.querySelector(".message-actions [data-message-action]"))return;
  cancelMessageHold();
  messageHoldRow=row;
  messageHoldPointerId=e.pointerId;
  messageHoldStartX=e.clientX;
  messageHoldStartY=e.clientY;
  messageHoldTriggered=false;
  messageHoldTimer=setTimeout(()=>{
    if(!messageHoldRow||!messageContainer.contains(messageHoldRow))return;
    messageHoldTriggered=true;
    clearMessageHoldTimer();
    suppressMessageClickUntil=Date.now()+1200;
    try{if(typeof navigator.vibrate==="function")navigator.vibrate(25);}catch(_){}
    openMessageActions(messageHoldRow);
  },500);
}
function trackMessageHoldMove(e){
  if(messageHoldPointerId===null||e.pointerId!==messageHoldPointerId||messageHoldTriggered)return;
  if(Math.hypot(e.clientX-messageHoldStartX,e.clientY-messageHoldStartY)>10)cancelMessageHold();
}
function endMessageHold(e){
  if(messageHoldPointerId!==null&&e.pointerId!==messageHoldPointerId)return;
  if(messageHoldTriggered){
    e.preventDefault();
    e.stopPropagation();
    suppressMessageClickUntil=Date.now()+1200;
  }else clearMessageHoldTimer();
  messageHoldRow=null;
  messageHoldPointerId=null;
}
messageContainer.addEventListener("pointerdown",beginMessageHold,true);
document.addEventListener("pointermove",trackMessageHoldMove,true);
document.addEventListener("pointerup",endMessageHold,true);
document.addEventListener("pointercancel",cancelMessageHold,true);
messageContainer.addEventListener("contextmenu",e=>{
  const target=e.target instanceof Element?e.target:null;
  if(target?.closest(".message-row .bubble")){e.preventDefault();e.stopPropagation();}
},true);
messageContainer.addEventListener("click",e=>{
  if(Date.now()<suppressMessageClickUntil){
    e.preventDefault();
    e.stopPropagation();
  }
},true);
$("#messages").addEventListener("click",async e=>{
 const replyCard=e.target.closest("[data-story-reply-open]");if(replyCard){const sid=replyCard.dataset.storyReplyOpen;try{const snap=await db.collection("stories").doc(sid).get();if(!snap.exists){connectToast("This story is no longer available.");return;}const s=snap.data()||{},created=s.createdAt?.toMillis?.()||0,expires=s.expiresAt?.toMillis?.()||created+86400000;if(!created||expires<=Date.now()){connectToast("This story has expired.");return;}const owner=normalizeStoryOwner(s),circle=[...document.querySelectorAll(".story-group-item")].find(x=>x.dataset.storyGroup===owner);if(circle)openStoryItem(circle);else openStoryItem({dataset:{storyId:sid,storyGroup:""}});}catch(err){connectToast("Could not open story: "+err.message);}return;}

  const requestAction=e.target.closest("[data-chat-request-action]");
  if(requestAction&&activeFriend){
    if(requestAction.dataset.chatRequestAction==="review"){chatRequestReviewOpen=true;await watchMessages();}
    else if(requestAction.dataset.chatRequestAction==="accept"){await saveChatPreference(activeFriend.uid,{restricted:false});chatRequestReviewOpen=false;await watchMessages();}
    return;
  }
  const photo=e.target.closest("[data-chat-photo-view]");
  if(photo){const all=[...$("#messages").querySelectorAll("[data-chat-photo-view]")];showChatPhotoAt(all.indexOf(photo));$("#chatPhotoViewer").classList.remove("hidden");return;}
  if(e.target.closest("[data-message-actions-close]")){e.preventDefault();e.stopPropagation();closeMessageActions();return;}
  const action=e.target.closest("[data-message-action]");
  if(action){e.preventDefault();e.stopPropagation();handleMessageAction(action.dataset.messageAction,action.closest("[data-message-id]")?.dataset.messageId);return;}
  const selectButton=e.target.closest("[data-select-message]");
  if(selectButton){
    const id=selectButton.dataset.selectMessage;
    if(selectedMessageIds.has(id))selectedMessageIds.delete(id);else selectedMessageIds.add(id);
    renderMessageSelectionState();
    return;
  }
  if(selectionMode){const row=e.target.closest("[data-message-id]");if(row){const id=row.dataset.messageId;if(selectedMessageIds.has(id))selectedMessageIds.delete(id);else selectedMessageIds.add(id);renderMessageSelectionState();}return;}
  const voicePlay=e.target.closest("[data-voice-play]");
  if(voicePlay){
    const audio=voicePlay.closest(".voice-note-message")?.querySelector("audio.voice-note-player");
    if(!audio)return;
    if(!audio.src){await loadVoiceAudio(audio);}
    if(audio.paused){try{await audio.play();}catch(err){console.warn("Voice playback failed:",err);}}
    else audio.pause();
    return;
  }
});
function updateMessageSelectionBar(){const bar=$("#messageSelectionBar");if(!bar)return;bar.classList.toggle("hidden",!selectionMode);$("#selectedMessageCount").textContent=selectedMessageIds.size+" selected";$("#deleteSelectedMessages").disabled=selectedMessageIds.size===0;}
function renderMessageSelectionState(){const rows=$("#messages")?.querySelectorAll("[data-message-id]")||[];rows.forEach(row=>{const id=row.dataset.messageId,selected=selectedMessageIds.has(id);row.classList.toggle("is-selected",selected);const btn=row.querySelector("[data-select-message]");if(btn){btn.classList.toggle("is-selected",selected);btn.textContent=selected?"✓":"";btn.setAttribute("aria-label",selected?"Deselect message":"Select message");}});if(selectionMode){rows.forEach(row=>{if(!row.querySelector("[data-select-message]")){const id=row.dataset.messageId,selected=selectedMessageIds.has(id),btn=document.createElement("button");btn.type="button";btn.className="message-select-toggle"+(selected?" is-selected":"");btn.dataset.selectMessage=id;btn.textContent=selected?"✓":"";btn.setAttribute("aria-label",selected?"Deselect message":"Select message");row.insertBefore(btn,row.firstChild);}});}else document.querySelectorAll("[data-select-message]").forEach(btn=>btn.remove());updateMessageSelectionBar();}
async function deleteActiveChat(mode){
  if(!activeFriend)return;
  const id=chatId(me.uid,activeFriend.uid);
  const chatRef=db.collection("chats").doc(id);
  if(mode==="me"){
    if(!confirm("Delete this chat for you? The other person will still have their messages."))return;
    try{
      await chatRef.collection("hidden").doc(me.uid).set({deletedAt:serverTime()});
      if(stopMessages){stopMessages();stopMessages=null;}
      $("#messages").innerHTML="";
      connectToast("Chat deleted for you. New messages will appear here.");
    }catch(err){connectToast("Could not delete chat: "+err.message);}
    return;
  }
  if(!confirm("Delete this conversation and its messages for BOTH people? This cannot be undone."))return;
  try{
    if(stopMessages){stopMessages();stopMessages=null;}
    const messages=chatRef.collection("messages");
    while(true){
      const page=await messages.limit(400).get();
      if(page.empty)break;
      const batch=db.batch();
      page.docs.forEach(doc=>batch.delete(doc.ref));
      await batch.commit();
      if(page.size<400)break;
    }
    await chatRef.collection("hidden").doc(me.uid).set({deletedAt:serverTime()});
    $("#messages").innerHTML="";
    connectToast("Conversation messages deleted for everyone.");
  }catch(err){connectToast("Could not delete all messages: "+err.message);}
}
const CHAT_WALLPAPERS=[["navy","Dark navy"],["purple","Purple gradient"],["sunset","Sunset"],["ocean","Ocean"],["stars","Stars"],["blue-wave","Blue wave"],["abstract","Abstract patterns"],["midnight","Midnight"]];
let chatRequestReviewOpen=false;
function chatPref(){return activeFriend?(chatPreferences[activeFriend.uid]||{}):{};}
function isChatBlocked(){return chatPref().blocked===true;}
function updateChatHeaderStatus(){
 const el=$("#chatStatus");if(!el||!activeFriend)return;
 const state=friendPresenceText(activeFriend);
 el.textContent=state.text;
 el.classList.toggle("is-online",state.online);
 el.classList.toggle("is-offline",!state.online);
}
const CHAT_WALLPAPER_BACKGROUNDS={
 navy:"linear-gradient(145deg,#071426 0%,#10233e 100%)",
 purple:"linear-gradient(135deg,#24104d 0%,#7136a8 52%,#17254e 100%)",
 sunset:"linear-gradient(135deg,#ff5f6d 0%,#ffc371 100%)",
 ocean:"linear-gradient(135deg,#031d3b 0%,#087f9e 55%,#57b5c5 100%)",
 stars:"radial-gradient(#dbeafe 1px,transparent 1.5px),radial-gradient(#93c5fd 1px,transparent 1.5px),linear-gradient(135deg,#071426,#101d33)",
 "blue-wave":"radial-gradient(ellipse at 20% 100%,#2563eb 0%,transparent 50%),radial-gradient(ellipse at 90% 0%,#38bdf8 0%,transparent 45%),#071a38",
 abstract:"repeating-linear-gradient(135deg,#101d33 0 16px,#1b3760 16px 32px,#0b2444 32px 48px)",
 midnight:"radial-gradient(circle at 20% 20%,#264a78 0 2px,transparent 3px),linear-gradient(135deg,#050d1c,#152943)"
};
function chatWallpaperStorageKey(uid){return "connectSocialChatWallpapers:"+me.uid+":"+uid;}
function persistChatWallpaperLocal(uid,wallpaper){
 try{localStorage.setItem(chatWallpaperStorageKey(uid),wallpaper);}catch(e){console.warn("Wallpaper local cache unavailable:",e);}
}
async function loadChatWallpaperPreference(uid){
 let cached="";
 try{cached=localStorage.getItem(chatWallpaperStorageKey(uid))||"";}catch(e){}
 if(cached&&CHAT_WALLPAPER_BACKGROUNDS[cached])chatPreferences[uid]={...(chatPreferences[uid]||{}),wallpaper:cached};
 try{
  const snap=await chatPrefsRef().get(),all=snap.exists?snap.data():{},remote=all[uid]||{};
  chatPreferences[uid]={...(chatPreferences[uid]||{}),...remote};
  if(remote.wallpaper&&CHAT_WALLPAPER_BACKGROUNDS[remote.wallpaper])persistChatWallpaperLocal(uid,remote.wallpaper);
  else if(cached&&CHAT_WALLPAPER_BACKGROUNDS[cached])await saveChatPreference(uid,{wallpaper:cached});
 }catch(e){console.warn("Could not reload chat wallpaper preference:",e);}
 return chatPref().wallpaper||"navy";
}
function applyChatWallpaper(){
 const wallpaper=CHAT_WALLPAPER_BACKGROUNDS[chatPref().wallpaper]?"": "navy";
 const selected=CHAT_WALLPAPER_BACKGROUNDS[chatPref().wallpaper]?chatPref().wallpaper:"navy";
 const gradient=CHAT_WALLPAPER_BACKGROUNDS[selected];
 const messages=$("#messages"),conversation=$("#chatConversationView");
 if(messages){
  messages.dataset.chatWallpaper=selected;
  messages.style.setProperty("background",gradient,"important");
  messages.style.setProperty("background-color","transparent","important");
  messages.style.setProperty("background-image",gradient,"important");
 }
 if(conversation){
  conversation.dataset.chatWallpaper=selected;
  conversation.style.setProperty("background-color","transparent","important");
  conversation.style.setProperty("background-image","none","important");
 }
 if(activeFriend)persistChatWallpaperLocal(activeFriend.uid,selected);
}
function updateChatAccessState(){const f=$("#messageForm");if(f)f.classList.toggle("chat-composer-disabled",isChatBlocked());}
function chatMenuItem(action,icon,label,cls=""){return '<button type="button" class="chat-menu-item '+cls+'" data-chat-menu-action="'+action+'"><span class="chat-menu-icon">'+icon+'</span><span class="chat-menu-label">'+label+'</span></button>';}
function renderChatMenu(){
 const p=chatPref(),on=p.notificationsEnabled!==false;
 $("#chatMenu").innerHTML=chatMenuItem("profile","♙","View profile")+chatMenuItem("search","⌕","Search in chat")+chatMenuItem("media","▧","Media, links and docs")+chatMenuItem("wallpaper","◐","Chat wallpaper")+'<div class="chat-menu-divider"></div>'+chatMenuItem("select","☑","Select messages")+'<button type="button" class="chat-menu-item chat-menu-switch" data-chat-menu-action="notifications" role="switch" aria-checked="'+on+'"><span class="chat-menu-icon">♢</span><span class="chat-menu-label">Message notifications</span><span class="chat-menu-switch-track '+(on?"is-on":"")+'"><i></i></span></button>'+'<div class="chat-menu-divider"></div>'+chatMenuItem("clear","⌫","Clear chat")+chatMenuItem("delete-me","▱","Delete for me","is-danger")+chatMenuItem("delete-everyone","✕","Delete for everyone","is-danger")+'<div class="chat-menu-divider"></div>'+chatMenuItem("restrict","↗",p.restricted?"Unrestrict user":"Restrict user")+chatMenuItem("block","⊗",p.blocked?"Unblock user":"Block user",p.blocked?"":"is-danger")+chatMenuItem("report","⚑","Report user","is-danger");
}
function closeChatMenu(){$("#chatMenu")?.classList.remove("open");$("#chatMenuBtn")?.setAttribute("aria-expanded","false");}
function openChatMenu(){const menu=$("#chatMenu"),btn=$("#chatMenuBtn");if(!menu||!btn||!activeFriend)return;renderChatMenu();if(menu.parentElement!==document.body)document.body.appendChild(menu);Object.assign(menu.style,{position:"fixed",top:"72px",right:"12px",left:"auto",width:"min(310px, calc(100vw - 24px))",maxHeight:"80dvh",overflowY:"auto",zIndex:"999999"});menu.classList.add("open");btn.setAttribute("aria-expanded","true");}
function toggleChatMenu(e){e.preventDefault();e.stopPropagation();$("#chatMenu")?.classList.contains("open")?closeChatMenu():openChatMenu();}
function showChatSheet(title,subtitle,html){
 let root=$("#chatToolSheet");
 if(!root){root=document.createElement("div");root.id="chatToolSheet";root.className="chat-tool-sheet hidden";root.innerHTML='<div class="chat-tool-sheet-backdrop" data-sheet-close></div><section class="chat-tool-sheet-panel" role="dialog" aria-modal="true"><div class="chat-tool-sheet-handle"></div><header><div><h2 data-sheet-title></h2><p data-sheet-subtitle></p></div><button type="button" data-sheet-close aria-label="Close">×</button></header><div data-sheet-content></div></section>';document.body.appendChild(root);}
 root.querySelector("[data-sheet-title]").textContent=title;root.querySelector("[data-sheet-subtitle]").textContent=subtitle;root.querySelector("[data-sheet-content]").innerHTML=html;root.classList.remove("hidden");
}
function openWallpaperSheet(){const selected=chatPref().wallpaper||"navy";showChatSheet("Chat wallpaper","Suggested by Connect Social",'<div class="chat-wallpaper-grid">'+CHAT_WALLPAPERS.map(w=>'<button type="button" class="chat-wallpaper-option '+(w[0]===selected?"is-selected":"")+'" data-wallpaper="'+w[0]+'"><span class="chat-wallpaper-preview wallpaper-'+w[0]+'">'+(w[0]===selected?'<i>✓</i>':"")+'</span><span>'+w[1]+'</span></button>').join("")+'</div>');}
async function openChatMedia(){
 showChatSheet("Media, links and docs","Shared in this conversation","<p>Loading shared items…</p>");
 try{const s=await db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("messages").orderBy("createdAt","desc").limit(100).get(),items=[];s.docs.forEach(d=>{const m=d.data();if(m.photoData)items.push('<a class="chat-media-item" href="'+esc(m.photoData)+'" target="_blank" rel="noopener"><img src="'+esc(m.photoData)+'" alt="Photo"><span>Photo</span></a>');if(m.voiceNoteId)items.push('<div class="chat-media-item">🎙 Voice note</div>');(String(m.text||"").match(/https?:\/\/[^\s]+/g)||[]).forEach(u=>items.push('<a class="chat-media-item chat-media-link" href="'+esc(u)+'" target="_blank" rel="noopener">↗ '+esc(u)+'</a>'));if(m.fileUrl||m.documentUrl)items.push('<a class="chat-media-item" href="'+esc(m.fileUrl||m.documentUrl)+'" target="_blank" rel="noopener">▤ Document</a>');});$("#chatToolSheet [data-sheet-content]").innerHTML=items.length?'<div class="chat-media-grid">'+items.join("")+'</div>':'<p>No shared media, links or documents yet.</p>';}catch(e){$("#chatToolSheet [data-sheet-content]").textContent="Could not load shared items: "+e.message;}
}
async function clearChatForMe(){if(!confirm("Clear this chat for you only? The other person keeps their messages."))return;try{await db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("hidden").doc(me.uid).set({deletedAt:serverTime()});await watchMessages();}catch(e){connectToast("Could not clear chat: "+e.message);}}
async function deleteChatForMe(){if(!confirm("Delete this conversation from your chat list? The other person keeps their messages."))return;const uid=activeFriend.uid;try{await db.collection("chats").doc(chatId(me.uid,uid)).collection("hidden").doc(me.uid).set({deletedAt:serverTime()});await saveChatPreference(uid,{deleted:true});if(stopMessages)stopMessages();stopMessages=null;activeFriend=null;$("#messages").innerHTML="";show($("#chatConversationView"),false);show($("#chatFriendsView"),true);renderChatContacts(Object.values(watchChatPreviews.liveProfiles||{}));}catch(e){connectToast("Could not delete chat: "+e.message);}}
async function deleteOwnMessagesForEveryone(){if(!confirm("Delete all messages you sent in this chat for both people? The other person's messages will remain."))return;try{const q=await db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("messages").where("uid","==",me.uid).get();for(let i=0;i<q.docs.length;i+=400){const b=db.batch();q.docs.slice(i,i+400).forEach(d=>b.update(d.ref,{deletedForEveryone:true,text:"",photoData:firebase.firestore.FieldValue.delete(),voiceNoteId:firebase.firestore.FieldValue.delete(),deletedAt:serverTime()}));await b.commit();}connectToast("Your messages were deleted for everyone.");}catch(e){connectToast("Could not delete your messages: "+e.message);}}
async function handleChatMenuAction(action){
 if(!activeFriend)return;const uid=activeFriend.uid,p=chatPref();closeChatMenu();
 if(action==="profile"){openPublicProfile(uid);return;}
 if(action==="search"){const q=prompt("Search for a word or phrase in this chat:");if(q===null)return;const rows=[...$("#messages").querySelectorAll("[data-message-id]")];rows.forEach(x=>x.classList.toggle("chat-search-match",!!q.trim()&&x.textContent.toLowerCase().includes(q.trim().toLowerCase())));const found=rows.find(x=>x.classList.contains("chat-search-match"));if(found)found.scrollIntoView({behavior:"smooth",block:"center"});else if(q.trim())connectToast("No matching messages in the loaded chat.");return;}
 if(action==="media"){openChatMedia();return;}if(action==="wallpaper"){openWallpaperSheet();return;}if(action==="select"){selectionMode=true;selectedMessageIds.clear();renderMessageSelectionState();return;}
 if(action==="notifications"){try{await saveChatPreference(uid,{notificationsEnabled:p.notificationsEnabled===false});renderChatMenu();}catch(e){connectToast("Could not save preference: "+e.message);}return;}
 if(action==="clear"){clearChatForMe();return;}if(action==="delete-me"){deleteChatForMe();return;}if(action==="delete-everyone"){deleteOwnMessagesForEveryone();return;}
 if(action==="restrict"){try{await saveChatPreference(uid,{restricted:!p.restricted});chatRequestReviewOpen=false;await watchMessages();}catch(e){connectToast("Could not update restriction: "+e.message);}return;}
 if(action==="block"){const next=!p.blocked;if(next&&!confirm("Block this person? They will not be able to send you new messages or view your profile and active status."))return;try{await saveChatPreference(uid,{blocked:next});updateChatAccessState();await watchMessages();if(next)connectToast("Person blocked. Use this menu to unblock.");}catch(e){connectToast("Could not update block: "+e.message);}return;}
 if(action==="report"){const n=prompt("Report reason:\n1. Spam\n2. Harassment\n3. Fake account\n4. Other");if(n===null)return;const reasons=["Spam","Harassment","Fake account","Other"],reason=reasons[Number(n)-1];if(!reason){connectToast("Choose 1, 2, 3 or 4.");return;}const extra=reason==="Other"?(prompt("Optional details:")||""):"";try{await db.collection("reports").add({uid:me.uid,category:"Chat",target:uid,details:("Chat report: "+reason+" "+extra).slice(0,1500),status:"open",createdAt:serverTime()});connectToast("Report submitted privately to the admin team.");}catch(e){connectToast("Could not submit report: "+e.message);}return;}
}
$("#chatMenuBtn")?.addEventListener("click",toggleChatMenu);
$("#chatMenu")?.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("[data-chat-menu-action]");if(b)handleChatMenuAction(b.dataset.chatMenuAction);});
document.addEventListener("click",e=>{if(e.target.closest("#chatMenu")||e.target.closest("#chatMenuBtn"))return;closeChatMenu();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(messageActionOverlay)closeMessageActions();closeChatMenu();$("#chatToolSheet")?.classList.add("hidden");}});
window.addEventListener("resize",()=>{if($("#chatMenu")?.classList.contains("open"))openChatMenu();});
document.addEventListener("click",async e=>{if(e.target.closest("[data-sheet-close]")){$("#chatToolSheet")?.classList.add("hidden");return;}const w=e.target.closest("[data-wallpaper]");if(w&&activeFriend){try{const selected=w.dataset.wallpaper;if(!CHAT_WALLPAPER_BACKGROUNDS[selected])return;chatPreferences[activeFriend.uid]={...(chatPreferences[activeFriend.uid]||{}),wallpaper:selected};persistChatWallpaperLocal(activeFriend.uid,selected);applyChatWallpaper();await saveChatPreference(activeFriend.uid,{wallpaper:selected});applyChatWallpaper();openWallpaperSheet();}catch(err){applyChatWallpaper();connectToast("Wallpaper applied on this device, but Firebase could not save it: "+err.message);}}});
$("#cancelMessageSelection").onclick=()=>{selectionMode=false;selectedMessageIds.clear();renderMessageSelectionState();};
$("#deleteSelectedMessages").onclick=async()=>{
  if(!selectedMessageIds.size||!activeFriend)return;
  if(!confirm("Delete the selected messages for you? The other person will still see them."))return;
  const ids=[...selectedMessageIds],ref=db.collection("chats").doc(chatId(me.uid,activeFriend.uid)).collection("messages");
  try{await Promise.all(ids.map(id=>ref.doc(id).update({deletedFor:firebase.firestore.FieldValue.arrayUnion(me.uid)})));selectionMode=false;selectedMessageIds.clear();renderMessageSelectionState();}
  catch(err){connectToast("Could not delete the selected messages: "+err.message);}
};

$("#messageForm").onsubmit=async e=>{e.preventDefault();if(!activeFriend){connectToast("Choose a friend first.");return;}if(isChatBlocked()){connectToast("You blocked this person. Unblock them to send messages.");return;}if(pendingVoiceBlob){await sendPendingVoiceNote();return;}if(pendingChatPhotoData){await sendChatPhoto();return;}const text=$("#msgInput").value.trim();if(!text)return;const friendUid=activeFriend.uid,id=chatId(me.uid,friendUid),chatRef=db.collection("chats").doc(id);if(typingTimer)clearTimeout(typingTimer);setMyTyping(false).catch(()=>{});const send=$("#voiceNoteBtn");if(send)send.disabled=true;try{await chatRef.collection("messages").add({uid:me.uid,displayName:profile.displayName,text,createdAt:serverTime()});notify(friendUid,"message",text,profile.displayName).catch(err=>console.warn("Message notification failed:",err));$("#messageForm").reset();resizeChatMessageInput();updateChatComposerButton();chatRef.set({members:[me.uid,friendUid],updatedAt:serverTime()},{merge:true}).catch(err=>console.warn("Chat metadata update failed:",err));}catch(err){connectToast("Message failed: "+err.message);}finally{if(send)send.disabled=false;}};
function watchNotifications(){
  if(stopNotifications)stopNotifications();

  stopNotifications=db.collection("notifications")
    .where("to","==",me.uid)
    .orderBy("createdAt","desc")
    .limit(30)
    .onSnapshot(s=>{
      const visibleDocs=s.docs.filter(d=>{const n=d.data(),p=chatPreferences[n.from]||{};return n.type!=="message"||(p.notificationsEnabled!==false&&p.restricted!==true&&p.blocked!==true);});
      const unread=visibleDocs.filter(d=>!d.data().read).length;
      const notificationBadge=$("#notificationBadge");if(notificationBadge){notificationBadge.textContent="";notificationBadge.classList.toggle("is-visible",unread>0);}const mobileNotificationDot=$("#mobileNotificationDot");if(mobileNotificationDot)mobileNotificationDot.classList.toggle("is-visible",unread>0);const mobileMenuDot=$("#mobileNotificationMenuDot");if(mobileMenuDot)mobileMenuDot.classList.toggle("is-visible",unread>0);const headerDot=$("#headerNotificationDot");if(headerDot)headerDot.classList.toggle("has-unread",unread>0);

      $("#notifications").innerHTML=visibleDocs.map(d=>{
        const n=d.data();
        const preview=n.postPreview||"";

        return '<div class="notice '+(n.read?"read":"unread")+'" data-id="'+d.id+'" data-type="'+esc(n.type||"")+'" data-post-id="'+esc(n.postId||"")+'" data-from="'+esc(n.from||"")+'">'+
          esc(n.text)+' <small>'+(n.read?"Read":"• New")+'</small>'+
          (preview||n.hasPhoto?
            '<div class="notice-preview">'+
            (preview?esc(preview):"")+
            (n.hasPhoto?'<span class="notice-photo-label">📷 Includes a photo</span>':"")+
            '</div>':"")+
          '</div>';
      }).join("")||'<p class="muted">No notifications yet.</p>';

    },err=>{
      console.error("Notifications error:",err);
      $("#notifications").innerHTML=
        '<p class="muted">Could not load notifications: '+esc(err.message)+'</p>';
    });
}
$("#notifications").onclick=async e=>{
  const row=e.target.closest(".notice[data-id]");
  if(!row)return;

  try{
    await db.collection("notifications").doc(row.dataset.id).update({read:true});

    if(row.dataset.type==="like"||row.dataset.type==="comment"){
      setPage("feed");
      const post=document.getElementById("post-"+row.dataset.postId);
      if(post)post.scrollIntoView({behavior:"smooth",block:"center"});
    }

    else if(row.dataset.type==="message"){
      const uid=row.dataset.from;
      if(!uid)return;
      const s=await db.collection("users").doc(uid).get();
      if(!s.exists)return;
      activeFriend={...s.data(),uid};
      $("#chatAvatar").innerHTML=chatPresenceAvatar(activeFriend);
      $("#chatName").textContent=activeFriend.displayName||activeFriend.username;
      $("#chatStatus").textContent="";
      setPage("chats");
      await db.collection("chats").doc(chatId(me.uid,uid))
        .set({members:[me.uid,uid]},{merge:true});
      watchMessages();
      watchTyping();
    }

    else if(row.dataset.type==="friend_request"||row.dataset.type==="friend_accepted"){
      setPage("friends");
    }
  }catch(err){
    connectToast("Could not open notification: "+err.message);
  }
};
$("#markAllRead").onclick=async()=>{const snap=await db.collection("notifications").where("to","==",me.uid).where("read","==",false).limit(30).get();if(snap.empty)return;const batch=db.batch();snap.docs.forEach(d=>batch.update(d.ref,{read:true}));await batch.commit();};
async function presence(online){
  const user=auth.currentUser||me;if(!user)return;
  try{await db.collection("users").doc(user.uid).set({online:!!online,lastSeen:serverTime()},{merge:true});}
  catch(err){console.error("Presence update failed:",err);}
}
function isUserOnline(p){
  if(!p||p.showOnlineStatus===false||p.online!==true||!p.lastSeen)return false;
  let lastSeenMs=NaN;
  if(typeof p.lastSeen.toMillis==="function")lastSeenMs=p.lastSeen.toMillis();
  else if(typeof p.lastSeen.toDate==="function")lastSeenMs=p.lastSeen.toDate().getTime();
  else if(p.lastSeen instanceof Date)lastSeenMs=p.lastSeen.getTime();
  else if(typeof p.lastSeen==="number")lastSeenMs=p.lastSeen;
  else lastSeenMs=Date.parse(p.lastSeen);
  return Number.isFinite(lastSeenMs)&&Date.now()-lastSeenMs<120000;
}
auth.onAuthStateChanged(async u=>{
  me=u;
  const headerActions=$("#headerAccountActions");
  const mobileNav=document.querySelector(".mobile-bottom-nav");
  const setScreen=authenticated=>{
    show($("#authView"),!authenticated);
    show($("#homeView"),authenticated);
    show(mobileNav,authenticated);
    if(headerActions)headerActions.classList.toggle("hidden",!authenticated);
    if(!authenticated)closeMobileMoreMenu();
    document.body.classList.toggle("authenticated",authenticated);
  };
  if(stopAccountStatus){stopAccountStatus();stopAccountStatus=null;}
  if(!u){
    setScreen(false);
    if(window.presenceTimer){clearInterval(window.presenceTimer);window.presenceTimer=null;}
    [stopPosts,stopMessages,stopRequests,stopFriends,stopNotifications,stopSearch].forEach(f=>f&&f());
    if(watchFriends.presenceStops)watchFriends.presenceStops.forEach(unsub=>unsub());
    watchFriends.presenceStops=[];
    if(window.connectStopNotifications)window.connectStopNotifications();
    return;
  }
  setScreen(true);
  try{
    let suspensionHandled=false,suspensionReason="";
    const handleSuspension=()=>{
      if(suspensionHandled)return;
      suspensionHandled=true;
      connectToast("This Connect Social account is suspended. Reason: "+(suspensionReason||"Community rules review")+". Contact the app administrator if you believe this is a mistake.");
      auth.signOut();
    };
    stopAccountStatus=db.collection("users").doc(u.uid).onSnapshot(s=>{
      if(s.exists&&s.data().suspended===true){
        suspensionReason=s.data().suspensionReason||"";
        handleSuspension();
      }
    });
    const accountSnap=await db.collection("users").doc(u.uid).get();
    if(accountSnap.exists&&accountSnap.data().suspended===true){
      suspensionReason=accountSnap.data().suspensionReason||"";
      handleSuspension();
      return;
    }
    await loadProfile();
    setScreen(true);
    setPage("feed");
    watchPosts();watchMyProfilePosts();watchStories();watchRequests();watchFriends();
    if(window.connectWatchNotifications)window.connectWatchNotifications();else watchNotifications();
    loadFriendSuggestions();loadOwnFollowStats();await presence(true);
    if(window.presenceTimer)clearInterval(window.presenceTimer);
    window.presenceTimer=setInterval(()=>{if(document.visibilityState==="visible")presence(true);},30000);
    if(!window.connectPresenceHandlersInstalled){
      window.connectPresenceHandlersInstalled=true;
      document.addEventListener("visibilitychange",()=>presence(document.visibilityState==="visible"));
      window.addEventListener("pagehide",()=>presence(false));
      window.addEventListener("beforeunload",()=>presence(false));
    }
  }catch(e){
    console.error("Connect Social startup/network issue:",e);
    if(isOfflineError(e)){
      setScreen(true);
      if(!profile){try{const cached=localStorage.getItem("connectProfileCache:"+u.uid);if(cached)profile=JSON.parse(cached);}catch(cacheError){}}
      if(profile)renderProfile();
      connectToast("You are offline. Please check your connection and try again.",{retry:()=>window.location.reload(),error:e});
      return;
    }
    setScreen(true);
    connectToast("Connect Social could not refresh your account right now. Please try again.",{retry:()=>window.location.reload()});
  }
});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));

// Welcome-screen sign-up shortcut uses the existing sign-up tab and auth flow.
document.querySelector("#authSwitchSignup")?.addEventListener("click",()=>document.querySelector('.tab[data-mode="signup"]')?.click());
document.querySelector("#authSwitchLogin")?.addEventListener("click",()=>document.querySelector('.tab[data-mode="login"]')?.click());

/* Social interaction fixes: persistent comment likes, replies and owner controls. */
let socialReplyTarget = null, socialEditingCommentId = null, socialEditingCommentText = "";
const socialCommentLikeCache = Object.create(null);
function socialResetComposer(){
  socialReplyTarget=null;socialEditingCommentId=null;socialEditingCommentText="";
  const form=document.getElementById("socialOverlayCommentForm");if(!form)return;
  form.elements.comment.value="";socialUpdateComposerState();
}
function socialUpdateComposerState(){
  const form=document.getElementById("socialOverlayCommentForm");if(!form)return;
  const input=form.elements.comment,state=form.querySelector("[data-social-compose-state]"),send=form.querySelector('button[type="submit"]');
  state.replaceChildren();
  if(socialEditingCommentId){state.append("Editing comment ");input.placeholder="Edit your comment...";send.textContent="Save";state.classList.remove("hidden");}
  else if(socialReplyTarget){state.append("Replying to "+socialReplyTarget.name+" ");input.placeholder="Write a reply...";send.textContent="Reply";state.classList.remove("hidden");}
  else{state.classList.add("hidden");input.placeholder="Write a comment...";send.textContent="Send";}
  if(socialEditingCommentId||socialReplyTarget){const x=document.createElement("button");x.type="button";x.dataset.socialCancelCompose="";x.textContent="✕";state.append(x);}
}
function socialShowSheet(title,actions,data){
  document.getElementById("socialActionSheet")?.remove();
  const sheet=document.createElement("div");sheet.id="socialActionSheet";sheet.className="social-sheet-backdrop";
  sheet.dataset.postId=data.postId||"";sheet.dataset.commentId=data.commentId||"";
  sheet.innerHTML='<section class="social-action-sheet" role="dialog" aria-modal="true"><strong>'+esc(title)+'</strong>'+actions.map(a=>'<button type="button" data-social-sheet-action="'+a.action+'" class="'+(a.danger?'danger':'')+'">'+a.label+'</button>').join("")+'<button type="button" data-social-sheet-cancel>Cancel</button></section>';
  document.body.appendChild(sheet);sheet.addEventListener("click",e=>{if(e.target===sheet||e.target.closest("[data-social-sheet-cancel]"))sheet.remove();});
}
function socialConfirmDelete(message){
  return new Promise(resolve=>{
    const modal=document.createElement("div");modal.className="social-sheet-backdrop";
    modal.innerHTML='<section class="social-confirm-dialog" role="dialog" aria-modal="true"><p>'+esc(message)+'</p><div><button type="button" data-confirm-cancel>Cancel</button><button type="button" class="danger" data-confirm-delete>Delete</button></div></section>';
    document.body.appendChild(modal);
    modal.addEventListener("click",e=>{
      if(e.target===modal||e.target.closest("[data-confirm-cancel]")){modal.remove();resolve(false);}
      else if(e.target.closest("[data-confirm-delete]")){modal.remove();resolve(true);}
    });
  });
}
function socialEditPostModal(postId,oldText){
  document.getElementById("socialEditPostModal")?.remove();
  const modal=document.createElement("div");modal.id="socialEditPostModal";modal.className="social-sheet-backdrop";
  modal.innerHTML='<section class="social-edit-dialog" role="dialog" aria-modal="true"><h3>Edit post</h3><textarea maxlength="5000"></textarea><div><button type="button" data-post-edit-cancel>Cancel</button><button type="button" class="primary" data-post-edit-save>Save</button></div></section>';
  modal.querySelector("textarea").value=oldText||"";document.body.appendChild(modal);
  modal.querySelector("[data-post-edit-cancel]").onclick=()=>modal.remove();
  modal.querySelector("[data-post-edit-save]").onclick=async()=>{const text=modal.querySelector("textarea").value.trim();if(!text){connectToast("A post cannot be empty.");return;}try{const ref=db.collection("posts").doc(postId),s=await ref.get();if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only edit your own posts.");await ref.update({text:text,edited:true,updatedAt:serverTime()});modal.remove();if(activeSocialPostId===postId)await openSocialPost(postId);}catch(err){connectToast("Could not save post: "+err.message);}};
}
async function socialDeletePost(postId){
  const ref=db.collection("posts").doc(postId),s=await ref.get();
  if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only delete your own posts.");
  const comments=(await ref.collection("comments").get()).docs;
  for(const comment of comments){
    const likes=(await comment.ref.collection("likes").get()).docs;
    for(let i=0;i<likes.length;i+=400){const batch=db.batch();likes.slice(i,i+400).forEach(d=>batch.delete(d.ref));await batch.commit();}
  }
  for(const name of ["comments","reactions","likes"]){
    const docs=(name==="comments"?comments:(await ref.collection(name).get()).docs);
    for(let i=0;i<docs.length;i+=400){const batch=db.batch();docs.slice(i,i+400).forEach(d=>batch.delete(d.ref));await batch.commit();}
  }
  await ref.delete();document.getElementById("post-"+postId)?.remove();
  if(activeSocialPostId===postId){document.getElementById("socialPostOverlay")?.classList.add("hidden");activeSocialPostId=null;}
}
async function socialDeleteComment(commentId){
  const ref=db.collection("posts").doc(activeSocialPostId).collection("comments"),s=await ref.doc(commentId).get();
  if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only delete your own comments.");
  const all=(await ref.get()).docs,ids=new Set([commentId]);
  let changed=true;
  while(changed){changed=false;all.forEach(d=>{if(d.data().parentId&&ids.has(d.data().parentId)&&!ids.has(d.id)){ids.add(d.id);changed=true;}});}
  const docMap=new Map(all.map(d=>[d.id,d]));
  const depth=id=>{let n=0,d=docMap.get(id),seen=new Set();while(d&&d.data().parentId&&!seen.has(d.id)){seen.add(d.id);n++;d=docMap.get(d.data().parentId);}return n;};
  const removeDocs=all.filter(x=>ids.has(x.id)).sort((a,b)=>depth(b.id)-depth(a.id));
  for(const d of removeDocs){
    const likes=(await d.ref.collection("likes").get()).docs;
    for(let i=0;i<likes.length;i+=400){const batch=db.batch();likes.slice(i,i+400).forEach(x=>batch.delete(x.ref));await batch.commit();}
    await d.ref.delete();
  }
  await openSocialPost(activeSocialPostId);
}
showSocialPostMenu=function(){
  const id=activeSocialPostId;db.collection("posts").doc(id).get().then(s=>{
    if(!s.exists)return;
    if(s.data().uid===me.uid)socialShowSheet("Post options",[{action:"edit-post",label:"✏️ Edit post"},{action:"delete-post",label:"🗑️ Delete post",danger:true}],{postId:id});
    else socialShowSheet("Post options",[{action:"share-post",label:"↗ Share post"},{action:"report-post",label:"⚑ Report post"}],{postId:id});
  });
};
openSocialPost=async function(postId){
  if(!postId)return;
  activeSocialPostId=postId;
  const root=ensureSocialOverlay(),body=root.querySelector("#socialOverlayBody");
  root.classList.remove("hidden");
  body.innerHTML='<p class="muted">Loading post and comments…</p>';
  try{
    const ref=db.collection("posts").doc(postId);
    const ps=await ref.get();
    if(!ps.exists){body.innerHTML='<p class="muted">This post is no longer available.</p>';return;}
    const p=ps.data();
    const result=await Promise.all([ref.collection("comments").get(),ref.collection("reactions").get()]);
    const docs=result[0].docs,reactions=result[1].docs;
    const uids=[...new Set([p.uid,...docs.map(d=>d.data().uid)].filter(Boolean))];
    const userSnaps=await Promise.all(uids.map(uid=>db.collection("users").doc(uid).get().catch(()=>null)));
    const users={};
    userSnaps.forEach((snap,i)=>{if(snap&&snap.exists)users[uids[i]]=snap.data();});
    const userFor=uid=>users[uid]||{};
    const isVerified=uid=>{
      const u=userFor(uid);
      return u.verified===true||u.isVerified===true||u.is_verified===true;
    };
    await Promise.all(docs.map(async d=>{
      try{socialCommentLikeCache[d.id]=(await d.ref.collection("likes").get()).docs;}
      catch(_){socialCommentLikeCache[d.id]=[];}
    }));
    const time=d=>{
      const v=d.data().updatedAt||d.data().createdAt;
      return v&&v.toMillis?v.toMillis():0;
    };
    const roots=docs.filter(d=>!d.data().parentId);
    roots.sort((a,b)=>socialPostSort==="Oldest"?time(a)-time(b):time(b)-time(a));
    const children=new Map();
    docs.filter(d=>d.data().parentId).forEach(d=>{
      const parent=d.data().parentId;
      if(!children.has(parent))children.set(parent,[]);
      children.get(parent).push(d);
    });
    children.forEach(list=>list.sort((a,b)=>time(a)-time(b)));
    const render=d=>{
      const c=d.data(),u=userFor(c.uid);
      const name=c.displayName||c.username||u.displayName||u.username||"Member";
      const photo=c.photoURL||u.photoURL||u.profilePicture||u.avatar||"";
      const gender=c.gender||u.gender;
      const mine=c.uid===me.uid;
      const likes=socialCommentLikeCache[d.id]||[];
      const liked=likes.some(x=>x.id===me.uid);
      const replies=children.get(d.id)||[];
      const replyMarkup=replies.length
        ? '<button type="button" class="social-replies-toggle" data-replies-toggle="'+esc(d.id)+'" aria-expanded="false">View '+replies.length+' '+(replies.length===1?'reply':'replies')+' ⌄</button><div class="social-replies hidden" data-replies-for="'+esc(d.id)+'">'+replies.map(render).join("")+'</div>'
        : '';
      return '<article class="social-comment-row '+(c.parentId?'is-reply':'')+'" data-comment-id="'+esc(d.id)+'" data-comment-parent="'+esc(c.parentId||d.id)+'" data-comment-name="'+esc(name)+'">'+
        avatar(photo,name,gender)+
        '<div class="social-comment-content">'+
          '<div class="social-comment-line">'+
            '<div class="social-comment-bubble-wrap">'+
              '<div class="social-comment-bubble"><b>'+verifiedName(c.uid,name,isVerified(c.uid)||c.verified===true)+'</b><p>'+esc(c.text||"")+'</p></div>'+
              (likes.length?'<span class="social-comment-reaction-pill" aria-label="'+likes.length+' likes"><span>👍</span><b>'+likes.length+'</b></span>':'')+
            '</div>'+
            (mine?'<button type="button" class="social-comment-menu" data-comment-menu="'+esc(d.id)+'" aria-label="Comment options">⋯</button>':'')+
          '</div>'+
          '<div class="social-comment-meta"><small>'+esc(socialTime(c.updatedAt||c.createdAt))+'</small>'+
            (c.edited?'<small class="social-edited-label">Edited</small>':'')+
            '<button type="button" class="social-comment-action '+(liked?'is-liked':'')+'" data-comment-like="'+esc(d.id)+'" aria-pressed="'+(liked?'true':'false')+'">Like</button>'+
            '<button type="button" class="social-comment-action" data-comment-reply="'+esc(d.id)+'">Reply</button>'+
          '</div>'+
          replyMarkup+
        '</div>'+
        (replies.length?'<svg class="social-thread-line" aria-hidden="true" focusable="false"><path></path></svg>':'')+
      '</article>';
    };
    const counts={};
    reactions.forEach(d=>{const emoji=d.data().emoji;counts[emoji]=(counts[emoji]||0)+1;});
    const postLiked=reactions.some(d=>d.id===me.uid&&d.data().emoji==="👍");
    const postName=p.displayName||p.username||"Member";
    const postUser=userFor(p.uid);
    body.innerHTML=
      '<article class="social-full-post"><div class="post-head">'+avatar(p.photoURL||postUser.photoURL||postUser.profilePicture||postUser.avatar,postName,p.gender||postUser.gender)+'<div><b>'+
      verifiedName(p.uid,postName,isVerified(p.uid)||p.verified)+'</b><small>@'+esc(p.username||postUser.username||"")+' · '+esc(socialTime(p.createdAt))+(p.edited?' · Edited':'')+
      '</small></div></div>'+(p.text?captionMarkup(p.text):"")+
      (p.imageData?'<img class="social-full-post-image" src="data:image/jpeg;base64,'+esc(p.imageData)+'" alt="Post image">':'')+
      '<div class="social-post-counts"><button type="button" data-social-reaction-filter="all">'+Object.entries(counts).map(x=>x[0]+' '+x[1]).join(' ')+' · '+reactions.length+' reactions</button><span>'+roots.length+' comments</span></div>'+
      '<div class="social-full-post-actions"><button type="button" data-social-like class="'+(postLiked?'is-liked':'')+'">👍 Like</button><button type="button" data-social-scroll-comments>💬 Comment</button><button type="button" data-social-share>↗ Share</button></div></article>'+
      '<div class="social-comments-heading"><h3>All comments</h3><span>'+roots.length+'</span></div>'+
      '<nav class="social-comment-sorts">'+["Recent","Newest","Oldest"].map(x=>'<button type="button" data-social-sort="'+x+'" class="'+(socialPostSort===x?'active':'')+'">'+x+'</button>').join('')+'</nav>'+
      '<div class="social-comments-list">'+(roots.map(render).join('')||'<p class="muted">No comments yet. Be the first to comment.</p>')+'</div>';
    socialUpdateComposerState();
  }catch(err){
    body.innerHTML='<p class="muted">Could not load this post: '+esc(err.message)+'</p>';
  }
};
function socialDrawThreadLine(row){
  if(!row||!row.classList.contains("thread-expanded"))return;
  const replies=row.querySelector(":scope > .social-comment-content > .social-replies");
  const svg=row.querySelector(":scope > .social-thread-line");
  const parentAvatar=row.querySelector(":scope > .avatar");
  const replyRows=replies&&!replies.classList.contains("hidden")?[...replies.querySelectorAll(":scope > .social-comment-row")]:[];
  const lastReply=replyRows[replyRows.length-1];
  const replyAvatar=lastReply?.querySelector(":scope > .avatar");
  if(!svg||!parentAvatar||!replyAvatar)return;
  const base=row.getBoundingClientRect(),parent=parentAvatar.getBoundingClientRect(),target=replyAvatar.getBoundingClientRect();
  const width=Math.max(1,row.clientWidth),height=Math.max(1,target.top+target.height/2-base.top);
  const x1=parent.left+parent.width/2-base.left,y1=parent.bottom-base.top;
  const x2=target.left-base.left,y2=target.top+target.height/2-base.top;
  const bend=Math.min(14,Math.max(6,(x2-x1)/2));
  svg.setAttribute("viewBox","0 0 "+width+" "+height);
  svg.setAttribute("width",String(width));svg.setAttribute("height",String(height));
  svg.style.width=width+"px";svg.style.height=height+"px";
  const path=svg.querySelector("path");
  path.setAttribute("d","M "+x1+" "+y1+" L "+x1+" "+(y2-bend)+" Q "+x1+" "+y2+" "+(x1+bend)+" "+y2+" L "+x2+" "+y2);
}
window.addEventListener("resize",()=>{
  document.querySelectorAll(".social-comment-row.thread-expanded").forEach(socialDrawThreadLine);
});
(function(){
  const root=ensureSocialOverlay();if(root.dataset.socialInteractions==="yes")return;root.dataset.socialInteractions="yes";
  root.addEventListener("click",async e=>{
    if(e.target.closest("[data-social-cancel-compose]")){socialResetComposer();return;}
    const repliesToggle=e.target.closest("[data-replies-toggle]");
    if(repliesToggle){
      const replies=root.querySelector('[data-replies-for="'+repliesToggle.dataset.repliesToggle+'"]');
      if(replies){
        const opening=replies.classList.contains("hidden");
        replies.classList.toggle("hidden",!opening);
        const parentRow=replies.closest(".social-comment-row");
        parentRow?.classList.toggle("thread-expanded",opening);
        repliesToggle.setAttribute("aria-expanded",opening?"true":"false");
        const count=replies.querySelectorAll(":scope > .social-comment-row").length;
        repliesToggle.textContent=opening?"Hide replies ⌃":"View "+count+" "+(count===1?"reply":"replies")+" ⌄";
        if(opening)requestAnimationFrame(()=>socialDrawThreadLine(parentRow));
      }
      return;
    }
    const like=e.target.closest("[data-comment-like]");
    if(like){const r=db.collection("posts").doc(activeSocialPostId).collection("comments").doc(like.dataset.commentLike).collection("likes").doc(me.uid);try{await db.runTransaction(async tx=>{const s=await tx.get(r);if(s.exists)tx.delete(r);else tx.set(r,{uid:me.uid,createdAt:serverTime()});});await openSocialPost(activeSocialPostId);}catch(err){connectToast("Could not update comment like: "+err.message);}return;}
    const reply=e.target.closest("[data-comment-reply]");
    if(reply){const row=reply.closest("[data-comment-id]");socialReplyTarget={id:row?.dataset.commentParent||reply.dataset.commentReply,name:row?.dataset.commentName||"Member"};socialEditingCommentId=null;socialUpdateComposerState();const input=root.querySelector("#socialOverlayCommentForm input");input.focus();input.scrollIntoView({block:"nearest",behavior:"smooth"});return;}
    const menu=e.target.closest("[data-comment-menu]");
    if(menu){socialShowSheet("Comment options",[{action:"edit-comment",label:"✏️ Edit comment"},{action:"delete-comment",label:"🗑️ Delete comment",danger:true}],{commentId:menu.dataset.commentMenu});return;}
  });
  root.addEventListener("submit",async e=>{
    if(e.target.id!=="socialOverlayCommentForm")return;e.preventDefault();e.stopImmediatePropagation();
    const text=e.target.elements.comment.value.trim();if(!text||!activeSocialPostId)return;
    const ref=db.collection("posts").doc(activeSocialPostId).collection("comments");
    try{
      if(socialEditingCommentId){const d=ref.doc(socialEditingCommentId),s=await d.get();if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only edit your own comments.");await d.update({text:text,edited:true,updatedAt:serverTime()});}
      else{const data={uid:me.uid,displayName:profile.displayName,username:profile.username,photoURL:profile.photoURL||"",text:text,createdAt:serverTime()};if(socialReplyTarget)data.parentId=socialReplyTarget.id;await ref.add(data);}
      socialResetComposer();await openSocialPost(activeSocialPostId);
    }catch(err){connectToast("Could not save comment: "+err.message);}
  },true);
})();
document.addEventListener("click",async e=>{
  const owner=e.target.closest("[data-post-owner-menu]");
  if(owner){const id=owner.dataset.postOwnerMenu,s=await db.collection("posts").doc(id).get();if(s.exists&&s.data().uid===me.uid)socialShowSheet("Post options",[{action:"edit-post",label:"✏️ Edit post"},{action:"delete-post",label:"🗑️ Delete post",danger:true}],{postId:id});return;}
  const b=e.target.closest("[data-social-sheet-action]");if(!b)return;
  const sheet=b.closest(".social-sheet-backdrop"),kind=b.dataset.socialSheetAction;
  try{
    if(kind==="edit-post"||kind==="delete-post"){const id=sheet.dataset.postId,s=await db.collection("posts").doc(id).get();if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only manage your own posts.");sheet.remove();if(kind==="edit-post")socialEditPostModal(id,s.data().text||"");else if(await socialConfirmDelete("Delete this post? This cannot be undone.")){await socialDeletePost(id);connectToast("Post deleted");}}
    else if(kind==="edit-comment"||kind==="delete-comment"){const id=sheet.dataset.commentId,r=db.collection("posts").doc(activeSocialPostId).collection("comments").doc(id),s=await r.get();if(!s.exists||s.data().uid!==me.uid)throw new Error("You can only manage your own comments.");sheet.remove();if(kind==="edit-comment"){socialEditingCommentId=id;socialEditingCommentText=s.data().text||"";socialReplyTarget=null;const form=document.getElementById("socialOverlayCommentForm");form.elements.comment.value=socialEditingCommentText;socialUpdateComposerState();form.elements.comment.focus();}else if(await socialConfirmDelete("Delete this comment? This cannot be undone."))await socialDeleteComment(id);}
    else if(kind==="share-post"){sheet.remove();await runSocialPostAction("share");}
    else if(kind==="report-post"){sheet.remove();await runSocialPostAction("report");}
  }catch(err){connectToast("Could not complete this action: "+err.message);}
});
