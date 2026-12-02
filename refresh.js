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
