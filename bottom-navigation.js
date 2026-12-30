(function(){
"use strict";
function mount(){
 const host=document.getElementById("bottomNavigationMount");
 if(!host||host.querySelector(".mobile-bottom-nav"))return;
 host.innerHTML=`
 <nav class="mobile-bottom-nav hidden" aria-label="Main navigation">
  <button type="button" data-page="feed" aria-label="Home"><span class="bottom-nav-icon" aria-hidden="true">⌂</span><small>Home</small></button>
  <button type="button" data-page="search" aria-label="Search"><span class="bottom-nav-icon" aria-hidden="true">⌕</span><small>Search</small></button>
  <button type="button" data-page="create" class="bottom-nav-post" aria-label="Create post"><span class="bottom-nav-plus" aria-hidden="true">+</span><small>Post</small></button>
  <button type="button" data-page="notifications" aria-label="Notifications"><span class="bottom-nav-icon bottom-nav-notifications" aria-hidden="true">♧<i id="mobileNotificationDot" class="mobile-nav-dot"></i></span><small>Notifications</small></button>
  <button type="button" data-page="chats" aria-label="Messages"><span class="bottom-nav-icon bottom-nav-messages" aria-hidden="true">▢<i id="mobileMessageBadge" class="mobile-nav-count"></i></span><small>Messages</small></button>
  <button type="button" data-page="profile" aria-label="Profile"><span id="mobileProfileIcon" class="bottom-nav-profile">👤</span><small>Profile</small></button>
 </nav>`;
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
window.ConnectSocialBottomNavigation={mount};
})();