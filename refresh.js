/* Connect Social: pull-to-refresh and connection recovery */
(()=>{
  if(window.connectSocialRefreshInstalled)return;
  window.connectSocialRefreshInstalled=true;

  const indicator=document.createElement("div");
  indicator.id="connectRefreshIndicator";
  indicator.setAttribute("role","status");
  indicator.setAttribute("aria-live","polite");
  indicator.innerHTML='<span class="refresh-spinner" aria-hidden="true"></span><span class="refresh-label">Pull to refresh</span>';
  document.body.appendChild(indicator);

  const notice=document.createElement("div");
  notice.id="connectRefreshNotice";
  notice.setAttribute("role","status");
  notice.setAttribute("aria-live","polite");
  notice.innerHTML='<div class="refresh-notice-copy"><strong id="connectRefreshTitle">Connection problem</strong><p id="connectRefreshText">Check your internet connection and try again.</p></div><button id="connectRefreshRetry" class="primary" type="button">Retry</button>';
  const feed=document.getElementById("feedPage");
  if(feed)feed.insertBefore(notice,feed.firstChild);

  const label=indicator.querySelector(".refresh-label");
  const threshold=78;
  let startY=0,pulling=false,refreshing=false,pullDistance=0;

  function isFeedAtTop(){
    const home=document.getElementById("homeView");
    const page=document.getElementById("feedPage");
    return home&&!home.classList.contains("hidden")&&page&&!page.classList.contains("hidden")&&window.scrollY<=2;
  }
  function showIndicator(text,spinning=false){
    label.textContent=text;
    indicator.classList.add("visible");
    indicator.classList.toggle("refreshing",spinning);
  }
  function hideIndicator(){
    indicator.classList.remove("visible","refreshing");
  }
  function showNotice(title,message,showRetry=true){
    document.getElementById("connectRefreshTitle").textContent=title;
    document.getElementById("connectRefreshText").textContent=message;
    document.getElementById("connectRefreshRetry").classList.toggle("hidden",!showRetry);
    notice.classList.add("visible");
  }
  function hideNotice(){notice.classList.remove("visible");}

  async function refreshApp(){
    if(refreshing)return;
    if(!navigator.onLine){
      showNotice("You're offline","Connect to the internet, then tap Retry or pull down again.");
      return;
    }
    refreshing=true;
    showIndicator("Refreshing Connect Social…",true);
    hideNotice();
    try{
      if(!window.firebase||!firebase.firestore)throw new Error("The app connection service is not ready yet.");
      const db=firebase.firestore();
      await db.enableNetwork();
      // Confirm that Firestore can reach the server before restarting live feeds.
      await db.collection("posts").orderBy("createdAt","desc").limit(1).get({source:"server"});

      if(typeof watchPosts==="function")watchPosts();
      if(typeof watchStories==="function")watchStories();
      if(typeof watchRequests==="function")watchRequests();
      if(typeof watchFriends==="function")watchFriends();

      if(window.connectStopNotifications)window.connectStopNotifications();
      if(window.connectWatchNotifications)window.connectWatchNotifications();
      else if(typeof watchNotifications==="function")watchNotifications();

      const tasks=[];
      if(typeof loadFriendSuggestions==="function")tasks.push(loadFriendSuggestions());
      if(typeof loadOwnFollowStats==="function")tasks.push(loadOwnFollowStats());
      if(typeof presence==="function"&&firebase.auth().currentUser)tasks.push(presence(true));
      const results=await Promise.allSettled(tasks);
      const failed=results.find(result=>result.status==="rejected");
      if(failed)console.warn("Some Connect Social sections could not refresh:",failed.reason);

      label.textContent="You're all caught up";
      showIndicator("You're all caught up",false);
      hideNotice();
      window.setTimeout(hideIndicator,1100);
    }catch(error){
      console.warn("Connect Social refresh failed:",error);
      showIndicator("Refresh failed",false);
      showNotice("Couldn't refresh right now",navigator.onLine?"The server couldn't be reached. Please try again.":"Your internet connection is offline.");
      window.setTimeout(hideIndicator,1400);
    }finally{
      refreshing=false;
    }
  }

  document.getElementById("connectRefreshRetry").addEventListener("click",refreshApp);

  document.addEventListener("touchstart",event=>{
    if(refreshing||!isFeedAtTop()||event.touches.length!==1)return;
    startY=event.touches[0].clientY;
    pulling=true;
    pullDistance=0;
  },{passive:true});

  document.addEventListener("touchmove",event=>{
    if(!pulling||refreshing||event.touches.length!==1)return;
    const distance=event.touches[0].clientY-startY;
    if(distance<=0){pullDistance=0;hideIndicator();return;}
    pullDistance=Math.min(distance*.55,threshold+24);
    showIndicator(pullDistance>=threshold?"Release to refresh":"Pull to refresh");
    indicator.style.marginTop=Math.min(pullDistance*.35,34)+"px";
  },{passive:true});

  function finishPull(){
    if(!pulling)return;
    pulling=false;
    indicator.style.marginTop="0";
    if(pullDistance>=threshold)refreshApp();
    else hideIndicator();
    pullDistance=0;
  }
  document.addEventListener("touchend",finishPull,{passive:true});
  document.addEventListener("touchcancel",finishPull,{passive:true});

  window.addEventListener("offline",()=>{
    if(document.getElementById("homeView")&&!document.getElementById("homeView").classList.contains("hidden")){
      showNotice("You're offline","Your connection was lost. Reconnect and tap Retry to reload the latest updates.");
    }
  });
  window.addEventListener("online",()=>{
    if(notice.classList.contains("visible")){
      document.getElementById("connectRefreshTitle").textContent="Connection restored";
      document.getElementById("connectRefreshText").textContent="Tap Retry or pull down to load the latest updates.";
    }
  });
})();


/* Public profile relationship actions: follow, add friend, and unfriend. */
(()=> {
  const $ = selector => document.querySelector(selector);

  const relationshipStyle = document.createElement("style");
  relationshipStyle.textContent = `
    .profile-relationship-actions{display:flex;align-items:center;justify-content:center;gap:9px;flex-wrap:wrap;margin:16px 0}
    .profile-relationship-actions>button{min-width:125px}
    .profile-more-wrap{position:relative}
    .profile-more-menu{position:absolute;right:0;top:calc(100% + 7px);z-index:8;min-width:150px;padding:6px;background:var(--surface);border:1px solid var(--line);border-radius:11px;box-shadow:0 10px 28px rgba(0,0,0,.16)}
    .profile-more-menu button{width:100%;padding:10px 12px;text-align:left;border-radius:8px;background:transparent;color:#dc2626;font-weight:700}
    .profile-more-menu button:hover{background:rgba(220,38,38,.09)}
    .profile-relationship-actions button:disabled{opacity:.75}
  `;
  document.head.appendChild(relationshipStyle);

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const serverTime = () => firebase.firestore.FieldValue.serverTimestamp();

  openPublicProfile = async function(uid) {
    try {
      const db = firebase.firestore();
      const snap = await db.collection("users").doc(uid).get();
      if (!snap.exists) { alert("This profile is no longer available."); return; }
      const p = snap.data();
      const isMe = uid === me.uid;
      const [postsSnap, followersSnap, followingSnap, myFollowSnap, myFriendSnap, outgoingSnap, incomingSnap] = await Promise.all([
        db.collection("posts").where("uid","==",uid).limit(20).get(),
        db.collection("users").doc(uid).collection("followers").get(),
        db.collection("users").doc(uid).collection("following").get(),
        isMe ? Promise.resolve({exists:false}) : db.collection("users").doc(me.uid).collection("following").doc(uid).get(),
        isMe ? Promise.resolve({exists:false}) : db.collection("users").doc(me.uid).collection("friends").doc(uid).get(),
        isMe ? Promise.resolve({empty:true}) : db.collection("friendRequests").where("from","==",me.uid).where("to","==",uid).get(),
        isMe ? Promise.resolve({empty:true}) : db.collection("friendRequests").where("from","==",uid).where("to","==",me.uid).get()
      ]);
      const isFriend = !!myFriendSnap.exists;
      const isFollowing = !!myFollowSnap.exists;
      const outgoing = outgoingSnap.docs.some(doc => doc.data().status === "pending");
      const incoming = incomingSnap.docs.find(doc => doc.data().status === "pending");
      let relationshipButtons = "";
      if (!isMe) {
        relationshipButtons = `
          <div class="profile-relationship-actions">
            <button type="button" class="${isFollowing ? "secondary" : "primary"}" data-follow-uid="${esc(uid)}">${isFollowing ? "Following" : "+ Follow"}</button>
            ${isFriend
              ? `<button type="button" class="secondary" disabled aria-label="You are friends">✓ Friends</button><div class="profile-more-wrap"><button type="button" class="secondary" data-profile-more aria-expanded="false">••• More</button><div class="profile-more-menu hidden"><button type="button" class="profile-unfriend-action" data-profile-unfriend="${esc(uid)}">Unfriend</button></div></div>`
              : incoming
                ? `<button type="button" class="primary" data-profile-accept="${esc(incoming.id)}">Accept request</button>`
                : `<button type="button" class="secondary" data-profile-add-friend="${esc(uid)}" ${outgoing ? "disabled" : ""}>${outgoing ? "Request Sent" : "+ Add Friend"}</button>`}
          </div>`;
      }
      $("#publicProfileContent").innerHTML = `
        <div class="profile-preview-card">
          <div class="public-cover-photo">${p.coverPhotoURL ? '<img src="' + esc(p.coverPhotoURL) + '" alt="Cover photo">' : '<div class="public-cover-placeholder"></div>'}</div>
          ${avatar(p.photoURL,p.displayName||p.username,p.gender)}
          <h2>${verifiedName(uid,p.displayName||p.username||"User",p.verified===true)}</h2>
          <p>@${esc(p.username||"")}</p>
          <p>${esc(p.bio||"No bio yet.")}</p>
          ${p.showAgePublicly && Number.isInteger(p.age) ? `<p>Age: ${p.age}</p>` : ""}
          <p>${p.online ? "● Online" : "○ Offline"}</p>
          <div class="follow-stats">
            <span><b id="publicFollowersCount">${followersSnap.size}</b> Followers</span>
            <span><b>${followingSnap.size}</b> Following</span>
            <span><b>${isFriend ? "Friends" : "Member"}</b></span>
          </div>
          ${relationshipButtons}
        </div>
        <h3>Posts</h3>
        <div id="publicProfilePosts">
          ${postsSnap.docs.map(d => {
            const post = d.data();
            return '<div class="card"><p>' + esc(post.text||"") + '</p>' +
              (post.imageData ? '<img class="post-image" src="data:image/jpeg;base64,' + post.imageData + '" alt="Post photo">' : '') +
            '</div>';
          }).join("") || '<p class="muted">No posts yet.</p>'}
        </div>`;
      previousProfilePage = document.querySelector(".page:not(.hidden)");
      document.querySelectorAll(".page").forEach(page => page.classList.add("hidden"));
      const profilePage = $("#viewProfilePage");
      if (profilePage) profilePage.classList.remove("hidden");
      if (typeof refreshFollowButtons === "function") await refreshFollowButtons($("#publicProfileContent"));
    } catch (err) {
      alert("Could not load profile: " + err.message);
    }
  };

  document.addEventListener("click", async event => {
    const more = event.target.closest("[data-profile-more]");
    if (more) {
      const menu = more.parentElement.querySelector(".profile-more-menu");
      const opening = menu.classList.toggle("hidden") === false;
      more.setAttribute("aria-expanded", String(opening));
      return;
    }
    const unfriend = event.target.closest("[data-profile-unfriend]");
    if (unfriend) {
      const uid = unfriend.dataset.profileUnfriend;
      if (!confirm("Unfriend this person? They will be removed from your friends list.")) return;
      unfriend.disabled = true;
      try {
        const batch = firebase.firestore().batch();
        batch.delete(firebase.firestore().collection("users").doc(me.uid).collection("friends").doc(uid));
        batch.delete(firebase.firestore().collection("users").doc(uid).collection("friends").doc(me.uid));
        await batch.commit();
        await openPublicProfile(uid);
      } catch (err) {
        unfriend.disabled = false;
        alert("Could not unfriend this person: " + err.message);
      }
      return;
    }
    const add = event.target.closest("[data-profile-add-friend]");
    if (add) {
      const uid = add.dataset.profileAddFriend;
      add.disabled = true;
      try {
        const existing = await firebase.firestore().collection("friendRequests")
          .where("from","==",me.uid).where("to","==",uid).get();
        if (existing.docs.some(doc => doc.data().status === "pending")) { add.textContent = "Request Sent"; return; }
        await firebase.firestore().collection("friendRequests").add({
          from: me.uid, to: uid, fromName: profile.displayName,
          createdAt: serverTime(), status: "pending"
        });
        await notify(uid,"friend_request",profile.displayName + " sent you a friend request.",profile.displayName);
        add.textContent = "Request Sent";
      } catch (err) {
        add.disabled = false;
        alert("Could not send friend request: " + err.message);
      }
      return;
    }
    const accept = event.target.closest("[data-profile-accept]");
    if (accept) {
      const requestRef = firebase.firestore().collection("friendRequests").doc(accept.dataset.profileAccept);
      accept.disabled = true;
      try {
        const requestSnap = await requestRef.get();
        if (!requestSnap.exists) throw new Error("This request is no longer available.");
        const request = requestSnap.data();
        const batch = firebase.firestore().batch();
        batch.set(firebase.firestore().collection("users").doc(me.uid).collection("friends").doc(request.from), {uid:request.from,createdAt:serverTime()});
        batch.set(firebase.firestore().collection("users").doc(request.from).collection("friends").doc(me.uid), {uid:me.uid,createdAt:serverTime()});
        batch.update(requestRef,{status:"accepted"});
        await batch.commit();
        await notify(request.from,"friend_accepted",profile.displayName + " accepted your friend request.",profile.displayName);
        await openPublicProfile(request.from);
      } catch (err) {
        accept.disabled = false;
        alert("Could not accept friend request: " + err.message);
      }
    }
  });
})();


/* Find Friends redesign: profile cards, filters, mutual friends and relationship states. */
(()=>{
  const suggestions=document.getElementById("friendSuggestions");
  const results=document.getElementById("searchResults");
  const search=document.getElementById("userSearch");
  if(!suggestions||!results||!search)return;

  const state={people:[],filter:"suggested",searchStop:null};
  const clean=value=>String(value||"").trim().toLowerCase();
  const locationOf=p=>clean(p.city||p.location||p.hometown||p.country);
  const escapeText=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));

  function card(p){
    const display=p.displayName||p.username||"Connect member";
    let friendAction=p.isFriend
      ? '<button type="button" class="secondary" disabled>Friends</button>'
      : p.incomingId
        ? '<button type="button" class="primary" data-profile-accept="'+escapeText(p.incomingId)+'">Accept request</button>'
        : p.outgoing
          ? '<button type="button" class="secondary" disabled>Request Sent</button>'
          : '<button type="button" class="primary" data-action="request" data-uid="'+escapeText(p.uid)+'">+ Add Friend</button>';
    return '<article class="find-friend-card">'+
      '<div class="find-friend-card-top">'+
        '<button type="button" class="find-friend-avatar profile-open" data-profile-uid="'+escapeText(p.uid)+'">'+avatar(p.photoURL,display,p.gender)+'</button>'+
        '<button type="button" class="find-friend-name profile-open" data-profile-uid="'+escapeText(p.uid)+'"><strong>'+verifiedName(p.uid,display,p.verified===true)+'</strong><span>@'+escapeText(p.username||"member")+'</span></button>'+
        '<span class="find-friend-presence '+(p.online?'is-online':'')+'">'+(p.online?'● Online':'○ Offline')+'</span>'+
      '</div>'+
      '<p class="find-friend-bio">'+escapeText(p.bio||"New to Connect Social")+'</p>'+
      (p.mutualCount===null?'':'<div class="find-friend-mutual"><span aria-hidden="true">♧</span> '+p.mutualCount+' mutual '+(p.mutualCount===1?'friend':'friends')+'</div>')+
      '<div class="find-friend-actions">'+
        '<button type="button" class="secondary find-follow-btn" data-follow-uid="'+escapeText(p.uid)+'">'+(p.isFollowing?'Following':'Follow')+'</button>'+
        friendAction+
      '</div></article>';
  }

  function renderSuggestions(){
    let list=state.people.filter(p=>!p.isFriend);
    if(state.filter==="nearby"){
      const myLocation=locationOf(profile||{});
      if(!myLocation){
        suggestions.innerHTML='<div class="find-friends-empty"><strong>Nearby suggestions</strong><p>Add your city or location to your profile to see people nearby. Your exact device location is not used.</p></div>';
        return;
      }
      list=list.filter(p=>locationOf(p)===myLocation);
    }
    if(state.filter==="popular")list.sort((a,b)=>(b.followerCount||0)-(a.followerCount||0));
    suggestions.innerHTML=list.slice(0,12).map(card).join("")||'<p class="muted find-friends-empty">No suggestions in this category yet.</p>';
  }

  async function loadPeople(){
    suggestions.innerHTML='<p class="muted">Finding people to connect with…</p>';
    try{
      const [usersSnap,myFriends,myFollowing,outgoingSnap,incomingSnap]=await Promise.all([
        db.collection("users").orderBy("usernameLower").limit(40).get(),
        db.collection("users").doc(me.uid).collection("friends").get(),
        db.collection("users").doc(me.uid).collection("following").get(),
        db.collection("friendRequests").where("from","==",me.uid).get(),
        db.collection("friendRequests").where("to","==",me.uid).get()
      ]);
      const friendIds=new Set(myFriends.docs.map(d=>d.id));
      const followingIds=new Set(myFollowing.docs.map(d=>d.id));
      const outgoingIds=new Set(outgoingSnap.docs.filter(d=>d.data().status==="pending").map(d=>d.data().to));
      const incomingById=new Map(incomingSnap.docs.filter(d=>d.data().status==="pending").map(d=>[d.data().from,d.id]));
      const candidates=usersSnap.docs.filter(d=>d.id!==me.uid).slice(0,12);
      state.people=await Promise.all(candidates.map(async d=>{
        const p={...d.data(),uid:d.id};
        // Other members' friends lists are private in Firestore rules.
        // Omit mutual counts instead of reading another member's private friend list.
        const theirFollowers=await db.collection("users").doc(d.id).collection("followers").get();
        return {...p,isFriend:friendIds.has(d.id),isFollowing:followingIds.has(d.id),outgoing:outgoingIds.has(d.id),incomingId:incomingById.get(d.id)||"",mutualCount:null,followerCount:theirFollowers.size};
        return {...p,isFriend:friendIds.has(d.id),isFollowing:followingIds.has(d.id),outgoing:outgoingIds.has(d.id),incomingId:incomingById.get(d.id)||"",mutualCount,followerCount:theirFollowers.size};
      }));
      renderSuggestions();
    }catch(error){
      suggestions.innerHTML='<p class="muted">Could not load suggestions: '+escapeText(error.message)+'</p>';
    }
  }

  // Replace the existing loader so login and pull-to-refresh use the redesigned cards.
  loadFriendSuggestions=loadPeople;

  document.querySelectorAll("[data-friend-filter]").forEach(button=>{
    button.addEventListener("click",()=>{
      state.filter=button.dataset.friendFilter;
      document.querySelectorAll("[data-friend-filter]").forEach(item=>{
        const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-selected",String(active));
      });
      renderSuggestions();
    });
  });

  search.oninput=()=>{
    const q=clean(search.value);
    if(state.searchStop){state.searchStop();state.searchStop=null;}
    if(q.length<2){results.innerHTML="";return;}
    state.searchStop=db.collection("users").orderBy("usernameLower").startAt(q).endAt(q+"\uf8ff").limit(15).onSnapshot(async snap=>{
      try{
        const [friends,following,outgoing,incoming]=await Promise.all([
          db.collection("users").doc(me.uid).collection("friends").get(),
          db.collection("users").doc(me.uid).collection("following").get(),
          db.collection("friendRequests").where("from","==",me.uid).get(),
          db.collection("friendRequests").where("to","==",me.uid).get()
        ]);
        const friendIds=new Set(friends.docs.map(d=>d.id)),followingIds=new Set(following.docs.map(d=>d.id));
        const outgoingIds=new Set(outgoing.docs.filter(d=>d.data().status==="pending").map(d=>d.data().to));
        const incomingIds=new Map(incoming.docs.filter(d=>d.data().status==="pending").map(d=>[d.data().from,d.id]));
        const people=snap.docs.filter(d=>d.id!==me.uid).map(d=>({...d.data(),uid:d.id,isFriend:friendIds.has(d.id),isFollowing:followingIds.has(d.id),outgoing:outgoingIds.has(d.id),incomingId:incomingIds.get(d.id)||"",mutualCount:0}));
        results.innerHTML=people.map(card).join("")||'<p class="muted find-friends-empty">No matching people found.</p>';
        await refreshFollowButtons(results);
      }catch(error){results.innerHTML='<p class="muted">Search could not be completed: '+escapeText(error.message)+'</p>';}
    },error=>{results.innerHTML='<p class="muted">Search is unavailable: '+escapeText(error.message)+'</p>';});
  };

  // Keep follow state consistent after the existing follow handler changes it.
  document.addEventListener("click",event=>{
    const follow=event.target.closest("[data-follow-uid]");
    if(!follow)return;
    window.setTimeout(()=>{
      const uid=follow.dataset.followUid;
      const isFollowing=follow.textContent.trim().toLowerCase()==="following";
      state.people=state.people.map(p=>p.uid===uid?{...p,isFollowing}:p);
    },0);
  });
})();
