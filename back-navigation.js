/* Connect Social: consistent browser/device Back navigation */
(()=>{
  if(window.connectUniversalBackInstalled)return;
  window.connectUniversalBackInstalled=true;

  const $=s=>document.querySelector(s);
  const currentPage=()=>document.querySelector(".page:not(.hidden)")?.id?.replace(/Page$/,"")||"feed";
  const isOpen=el=>!!el&&!el.classList.contains("hidden");
  const stateFor=(page,screen="page",extra={})=>({connectSocial:true,page,screen,...extra});
  const toast=document.createElement("div");
  toast.id="connectBackNotice";
  toast.setAttribute("role","status");
  toast.setAttribute("aria-live","polite");
  toast.textContent="Press Back again to leave Connect Social";
  Object.assign(toast.style,{position:"fixed",left:"50%",bottom:"calc(24px + env(safe-area-inset-bottom, 0px))",transform:"translate(-50%,12px)",zIndex:"99999",padding:"11px 16px",borderRadius:"24px",background:"#242526",color:"#fff",fontSize:"14px",fontWeight:"600",boxShadow:"0 5px 20px rgba(0,0,0,.25)",opacity:"0",pointerEvents:"none",transition:"opacity .18s,transform .18s",maxWidth:"calc(100vw - 32px)",textAlign:"center",whiteSpace:"nowrap"});
  document.body.appendChild(toast);
  let toastTimer=0,exitArmedUntil=0,internalPop=false;

  function showExitNotice(){
    toast.style.opacity="1";toast.style.transform="translate(-50%,0)";
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{toast.style.opacity="0";toast.style.transform="translate(-50%,12px)";},1900);
  }
  function pushRoute(page,screen="page",extra={}){
    const next=stateFor(page,screen,extra),old=history.state;
    if(old?.connectSocial&&old.page===page&&old.screen===screen&&old.uid===extra.uid)return;
    history.pushState(next,"",location.href);
  }
  function closeTopOverlay(){
    const photo=$("#chatPhotoViewer");
    if(isOpen(photo)){ $("#chatPhotoViewerClose")?.click(); photo.classList.add("hidden");return true; }
    const story=$("#storyViewer");
    if(isOpen(story)){
      const close=story.querySelector("[data-story-close],.story-viewer-close,button[aria-label*='Close'],button[aria-label*='Back']");
      if(close)close.click();else story.classList.add("hidden");
      return true;
    }
    const detail=$("#notificationDetailModal");
    if(detail){detail.querySelector(".notification-detail-close")?.click();detail.remove();return true;}
    const settings=$("#profileSettingsArea");
    if(isOpen(settings)){settings.classList.add("hidden");document.body.classList.remove("profile-settings-open");return true;}
    const more=$("#mobileMoreMenu");
    if(isOpen(more)){more.classList.add("hidden");$("#mobileMoreBtn")?.setAttribute("aria-expanded","false");return true;}
    const context=document.querySelector(".context-menu-open");
    if(context){context.classList.remove("context-menu-open");return true;}
    const openMenu=document.querySelector(".notice-menu:not(.hidden)");
    if(openMenu){openMenu.classList.add("hidden");return true;}
    return false;
  }
  function restore(state){
    if(!state?.connectSocial){
      const page=currentPage();
      if(page==="feed"||page==="chats"||page==="profile"||page==="notifications")showExitNotice();
      return;
    }
    if(state.screen==="public-profile"){
      $("#backFromProfile")?.click();
      return;
    }
    if(state.screen==="chat"){
      setPage("chats");
      show($("#chatFriendsView"),false);
      show($("#chatConversationView"),true);
      return;
    }
    if(state.screen==="page"){
      setPage(state.page||"feed");
      if(state.page==="chats"){
        show($("#chatFriendsView"),true);
        show($("#chatConversationView"),false);
      }
    }
  }

  const originalSetPage=window.setPage;
  if(typeof originalSetPage==="function"){
    window.setPage=function(page){
      if(!internalPop&&page&&page!==currentPage())pushRoute(page,"page");
      return originalSetPage.apply(this,arguments);
    };
  }

  const originalOpenChat=window.openFriendChat;
  if(typeof originalOpenChat==="function"){
    window.openFriendChat=async function(uid){
      const result=await originalOpenChat.apply(this,arguments);
      if(window.activeFriend?.uid===uid||document.querySelector("#chatConversationView:not(.hidden)")){
        pushRoute("chats","chat",{uid});
      }
      return result;
    };
  }

  const originalOpenProfile=window.openPublicProfile;
  if(typeof originalOpenProfile==="function"){
    window.openPublicProfile=async function(uid){
      const result=await originalOpenProfile.apply(this,arguments);
      if(isOpen($("#viewProfilePage")))pushRoute(currentPage(),"public-profile",{uid});
      return result;
    };
  }

  $("#myProfileEdit")?.addEventListener("click",()=>pushRoute(currentPage(),"profile-settings"),true);

  window.addEventListener("popstate",event=>{
    if(closeTopOverlay()){
      const state=history.state;
      if(state?.connectSocial)history.pushState(state,"",location.href);
      return;
    }
    if(event.state?.connectSocial){
      internalPop=true;
      try{restore(event.state);}finally{internalPop=false;}
      exitArmedUntil=0;
      return;
    }
    const now=Date.now();
    if(now<exitArmedUntil){
      showExitNotice();
      history.pushState(stateFor(currentPage()),"",location.href);
    }else{
      exitArmedUntil=now+2200;
      showExitNotice();
      history.pushState(stateFor(currentPage()),"",location.href);
    }
  });

  // A starting in-app history entry lets Back be handled before leaving the site.
  if(!history.state?.connectSocial){
    history.pushState(stateFor(currentPage()),"",location.href);
  }
  window.addEventListener("keydown",e=>{
    if((e.altKey&&e.key==="ArrowLeft")||(e.metaKey&&e.key==="[")){
      e.preventDefault();history.back();
    }
  });
})();