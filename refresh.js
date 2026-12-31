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
      if (!snap.exists) { window.connectToast("This profile is no longer available."); return; }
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
      window.connectToast("Could not load profile: " + err.message);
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
        window.connectToast("Could not unfriend this person: " + err.message);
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
        window.connectToast("Could not send friend request: " + err.message);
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
        window.connectToast("Could not accept friend request: " + err.message);
      }
    }
  });
})();


/* Find Friends: verified-only suggestions and unrestricted live search. */
(()=>{
  const suggestions=document.getElementById("friendSuggestions");
  const results=document.getElementById("searchResults");
  const search=document.getElementById("userSearch");
  if(!suggestions||!results||!search)return;
  const clear=document.getElementById("userSearchClear");
  const cancel=document.getElementById("userSearchCancel");
  const recentBox=document.getElementById("recentPeopleSearches");
  const searchFilters=document.getElementById("peopleSearchFilters");
  const suggestionsSection=document.getElementById("findFriendsSuggestions");
  const state={people:[],filter:"suggested",searchFilter:"all",searchStop:null,allUsersPromise:null,allUsers:[],searching:false};
  const clean=value=>String(value||"").trim().toLowerCase();
  const isVerifiedValue=value=>value===true||String(value??"").trim().toLowerCase()==="true";
  const isVerifiedProfile=p=>isVerifiedValue(p&&p.verified);
  const locationOf=p=>clean(p.city||p.location||p.hometown||p.country);
  const escapeText=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const recentKey="connectSocialRecentPeopleSearches";
  function readRecent(){try{return JSON.parse(localStorage.getItem(recentKey)||"[]").filter(x=>typeof x==="string").slice(0,8);}catch(_){return [];}}
  function saveRecent(value){const q=String(value||"").trim();if(!q)return;const list=[q,...readRecent().filter(x=>clean(x)!==clean(q))].slice(0,8);localStorage.setItem(recentKey,JSON.stringify(list));}
  function renderRecent(){
    if(!recentBox)return;
    const items=readRecent();
    recentBox.innerHTML=items.length
      ? '<div class="recent-searches-heading"><b>Recent searches</b><button type="button" id="clearRecentPeopleSearches">Clear all</button></div>'+items.map(q=>'<button type="button" class="recent-search-item" data-recent-query="'+escapeText(q)+'"><span aria-hidden="true">◷</span>'+escapeText(q)+'</button>').join("")
      : '<p class="recent-searches-empty">Your recent searches will appear here.</p>';
    recentBox.classList.remove("hidden");
  }
  function setSearchMode(on){
    state.searching=on;
    if(suggestionsSection)suggestionsSection.classList.toggle("hidden",on);
    if(searchFilters)searchFilters.classList.toggle("hidden",!on||!search.value.trim());
    if(clear)clear.classList.toggle("hidden",!search.value);
    if(cancel)cancel.classList.toggle("hidden",!on);
  }
  function followButton(p){
    return '<button type="button" class="find-search-follow '+(p.isFollowing?'is-following':'')+'" data-follow-uid="'+escapeText(p.uid)+'">'+(p.isFollowing?'Following':'Follow')+'</button>';
  }
  function searchRow(p){
    const display=p.displayName||p.username||"Connect member";
    const verified=isVerifiedProfile(p);
    return '<article class="find-search-row">'+
      '<button type="button" class="find-search-avatar profile-open" data-profile-uid="'+escapeText(p.uid)+'">'+avatar(p.photoURL||p.profilePicture||p.avatar,display,p.gender)+'</button>'+
      '<button type="button" class="find-search-identity profile-open" data-profile-uid="'+escapeText(p.uid)+'"><strong>'+verifiedName(p.uid,display,verified)+'</strong><span>@'+escapeText(p.username||"member")+'</span></button>'+
      followButton(p)+'</article>';
  }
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
        '<button type="button" class="find-friend-avatar profile-open" data-profile-uid="'+escapeText(p.uid)+'">'+avatar(p.photoURL||p.profilePicture||p.avatar,display,p.gender)+'</button>'+
        '<button type="button" class="find-friend-name profile-open" data-profile-uid="'+escapeText(p.uid)+'"><strong>'+verifiedName(p.uid,display,isVerifiedProfile(p))+'</strong><span>@'+escapeText(p.username||"member")+'</span></button>'+
      '</div>'+
      '<p class="find-friend-bio">'+escapeText(p.bio||"New to Connect Social")+'</p>'+
      '<div class="find-friend-actions">'+
        '<button type="button" class="secondary find-follow-btn '+(p.isFollowing?'primary':'')+'" data-follow-uid="'+escapeText(p.uid)+'">'+(p.isFollowing?'Following':'Follow')+'</button>'+
        friendAction+
      '</div></article>';
  }
  function renderSuggestions(){
    let list=state.people.filter(p=>isVerifiedProfile(p)&&p.uid!==me.uid);
    if(state.filter==="nearby"){
      const myLocation=locationOf(profile||{});
      if(myLocation)list.sort((a,b)=>Number(locationOf(b)===myLocation)-Number(locationOf(a)===myLocation));
    }
    if(state.filter==="popular")list.sort((a,b)=>(b.followerCount||0)-(a.followerCount||0));
    suggestions.innerHTML=list.slice(0,40).map(card).join("")||
      '<p class="muted find-friends-empty">No verified accounts to suggest yet</p>';
  }
  async function loadPeople(){
    suggestions.innerHTML="";
    state.people=[];
    try{
      const [usersSnap,myFriends,myFollowing,outgoingSnap,incomingSnap]=await Promise.all([
        db.collection("users").get(),
        db.collection("users").doc(me.uid).collection("friends").get(),
        db.collection("users").doc(me.uid).collection("following").get(),
        db.collection("friendRequests").where("from","==",me.uid).get(),
        db.collection("friendRequests").where("to","==",me.uid).get()
      ]);
      const friendIds=new Set(myFriends.docs.map(d=>d.id));
      const followingIds=new Set(myFollowing.docs.map(d=>d.id));
      const outgoingIds=new Set(outgoingSnap.docs.filter(d=>d.data().status==="pending").map(d=>d.data().to));
      const incomingById=new Map(incomingSnap.docs.filter(d=>d.data().status==="pending").map(d=>[d.data().from,d.id]));
      // Diagnostic: inspect the exact profile badge field and the other legacy keys in live user documents.
      console.groupCollapsed("[Connect Social] Find Friends verification field audit");
      console.table(usersSnap.docs.map(d=>({uid:d.id,username:d.data().username||"",verified:d.data().verified,verifiedType:typeof d.data().verified,isVerified:d.data().isVerified,is_verified:d.data().is_verified})));
      console.info("Profile badge source: users/{uid}.verified. Accepted values: boolean true or string 'true'.");
      console.groupEnd();
      const verifiedDocs=usersSnap.docs.filter(d=>d.id!==me.uid&&isVerifiedProfile(d.data()));
      state.people=await Promise.all(verifiedDocs.map(async d=>{
        const p={...d.data(),uid:d.id};
        let followerCount=0;
        try{followerCount=(await db.collection("users").doc(d.id).collection("followers").get()).size;}catch(_){}
        return {...p,verified:true,isFriend:friendIds.has(d.id),isFollowing:followingIds.has(d.id),outgoing:outgoingIds.has(d.id),incomingId:incomingById.get(d.id)||"",followerCount};
      }));
      console.info("[Connect Social] Verified suggestion candidates:",state.people.map(p=>({uid:p.uid,username:p.username,following:p.isFollowing})));
      renderSuggestions();
    }catch(error){
      state.people=[];
      suggestions.innerHTML='<p class="muted">Could not load verified account suggestions: '+escapeText(error.message)+'</p>';
    }
  }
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
  function renderSearch(){
    const q=clean(search.value).replace(/^@/,"");
    if(!q){results.innerHTML="";if(searchFilters)searchFilters.classList.add("hidden");if(document.activeElement===search)renderRecent();return;}
    if(recentBox)recentBox.classList.add("hidden");
    if(searchFilters)searchFilters.classList.remove("hidden");
    const friends=state.allUsers.filter(p=>{
      if(p.uid===me.uid)return false;
      const name=clean(p.displayName),username=clean(p.username).replace(/^@/,"");
      return name.includes(q)||username.includes(q);
    });
    let list=friends;
    if(state.searchFilter==="verified")list=list.filter(isVerifiedProfile);
    if(state.searchFilter==="friends")list=list.filter(p=>p.isFriend);
    if(state.searchFilter==="nearby"){
      const mine=locationOf(profile||{});
      list=mine?list.filter(p=>locationOf(p)===mine):[];
    }
    results.innerHTML=list.slice(0,60).map(searchRow).join("")||
      '<p class="muted find-friends-empty">No matching people found.</p>';
    refreshFollowButtons(results);
  }
  async function ensureAllUsers(){
    if(state.allUsers.length)return state.allUsers;
    if(!state.allUsersPromise){
      state.allUsersPromise=db.collection("users").get().then(async snap=>{
        const [friends,following]=await Promise.all([
          db.collection("users").doc(me.uid).collection("friends").get(),
          db.collection("users").doc(me.uid).collection("following").get()
        ]);
        const friendIds=new Set(friends.docs.map(d=>d.id)),followingIds=new Set(following.docs.map(d=>d.id));
        state.allUsers=snap.docs.filter(d=>d.id!==me.uid).map(d=>({...d.data(),uid:d.id,isFriend:friendIds.has(d.id),isFollowing:followingIds.has(d.id)}));
        return state.allUsers;
      }).catch(error=>{state.allUsersPromise=null;throw error;});
    }
    return state.allUsersPromise;
  }
  async function updateSearch(){
    const q=clean(search.value);
    setSearchMode(Boolean(q));
    if(clear)clear.classList.toggle("hidden",!q);
    if(!q){results.innerHTML="";if(document.activeElement===search)renderRecent();else if(recentBox)recentBox.classList.add("hidden");return;}
    if(recentBox)recentBox.classList.add("hidden");
    results.innerHTML='<p class="muted">Searching people…</p>';
    try{await ensureAllUsers();renderSearch();}
    catch(error){results.innerHTML='<p class="muted">Search could not be completed: '+escapeText(error.message)+'</p>';}
  }
  search.addEventListener("focus",()=>{
    setSearchMode(true);
    if(!search.value.trim())renderRecent();
  });
  search.addEventListener("blur",()=>window.setTimeout(()=>{
    if(!search.value.trim()&&document.activeElement!==search){setSearchMode(false);if(recentBox)recentBox.classList.add("hidden");}
  },180));
  search.addEventListener("input",updateSearch);
  search.addEventListener("keydown",event=>{
    if(event.key==="Enter"&&search.value.trim())saveRecent(search.value.trim());
    if(event.key==="Escape"){search.value="";updateSearch();search.blur();}
  });
  if(clear)clear.addEventListener("click",()=>{search.value="";updateSearch();search.focus();});
  if(cancel)cancel.addEventListener("click",()=>{
    search.value="";state.searchFilter="all";document.querySelectorAll("[data-people-search-filter]").forEach(b=>b.classList.toggle("active",b.dataset.peopleSearchFilter==="all"));
    updateSearch();search.blur();setSearchMode(false);if(recentBox)recentBox.classList.add("hidden");
  });
  if(recentBox)recentBox.addEventListener("click",event=>{
    const recent=event.target.closest("[data-recent-query]");
    if(recent){search.value=recent.dataset.recentQuery;search.focus();updateSearch();return;}
    if(event.target.closest("#clearRecentPeopleSearches")){localStorage.removeItem(recentKey);renderRecent();}
  });
  document.querySelectorAll("[data-people-search-filter]").forEach(button=>{
    button.addEventListener("click",()=>{
      state.searchFilter=button.dataset.peopleSearchFilter;
      document.querySelectorAll("[data-people-search-filter]").forEach(item=>item.classList.toggle("active",item===button));
      renderSearch();
    });
  });
  if(suggestionsSection)suggestionsSection.classList.remove("hidden");
  setSearchMode(false);
  renderRecent();
  // Keep local search result follow buttons and suggestion cards in sync after follow actions.
  document.addEventListener("click",event=>{
    const follow=event.target.closest("[data-follow-uid]");
    if(!follow)return;
    const uid=follow.dataset.followUid;
    window.setTimeout(()=>{
      const isFollowing=follow.textContent.trim().toLowerCase()==="following";
      state.people=state.people.map(p=>p.uid===uid?{...p,isFollowing}:p);
      state.allUsers=state.allUsers.map(p=>p.uid===uid?{...p,isFollowing}:p);
      if(!search.value.trim())renderSuggestions();
    },80);
  });
})();
