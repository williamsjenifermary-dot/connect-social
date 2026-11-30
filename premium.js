// Connect Social Premium verification applications. No payment is collected until a secure provider is connected.
(() => {
  const auth=firebase.auth(), db=firebase.firestore();
  const $=id=>document.getElementById(id);
  const prices={
    NG:{currency:"NGN",plans:{weekly:"₦1,000",monthly:"₦3,000",yearly:"₦25,000"}},
    US:{currency:"USD",plans:{weekly:"$2.99",monthly:"$7.99",yearly:"$69.99"}},
    GB:{currency:"GBP",plans:{weekly:"£2.49",monthly:"£6.49",yearly:"£59.99"}}
  };
  let selectedPlan="monthly", currentUser=null, currentProfile=null;
  function detectCountry(){
    const locale=(navigator.language||"").toUpperCase();
    if(locale.endsWith("-US"))return "US";
    if(locale.endsWith("-GB"))return "GB";
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"";
    if(zone==="Europe/London")return "GB";
    if(zone.startsWith("America/"))return "US";
    return "NG";
  }
  function renderPlans(){
    const data=prices[$("premiumCountry").value];
    $("premiumPlans").innerHTML=[["weekly","Weekly","7 days"],["monthly","Monthly","30 days"],["yearly","Yearly","365 days"]].map(([id,label,duration])=>'<button type="button" class="premium-plan" data-premium-plan="'+id+'" aria-pressed="'+(selectedPlan===id)+'"><span><strong>'+label+'</strong><small>'+duration+'</small></span><b class="premium-plan-price">'+data.plans[id]+'</b></button>').join("");
  }
  function setStatus(text){$("premiumCurrentStatus").textContent=text;}
  async function loadState(user){
    currentUser=user;
    if(!user){setStatus("Sign in to apply for Premium verification.");$("premiumSubmit").disabled=true;return;}
    try{
      const [profileSnap,requestSnap]=await Promise.all([db.collection("users").doc(user.uid).get(),db.collection("verificationRequests").doc(user.uid).get()]);
      currentProfile=profileSnap.exists?profileSnap.data():{};
      if(currentProfile.verified===true){setStatus("Your profile is verified. Your blue badge is active.");$("premiumSubmit").disabled=true;return;}
      if(requestSnap.exists){
        const r=requestSnap.data();
        if(r.status==="awaiting_payment"){setStatus("Application received. Secure payment is not connected yet, so your request is on hold. You will not be charged.");$("premiumSubmit").disabled=true;return;}
        if(r.status==="rejected"){setStatus("Your previous application was rejected. Contact support before applying again.");$("premiumSubmit").disabled=true;}
        else setStatus("Your application status: "+r.status+".");
      }else setStatus("No application submitted yet.");
    }catch(err){setStatus("Could not load Premium status: "+err.message);}
  }
  $("premiumCountry").value=detectCountry();
  $("premiumCountry").addEventListener("change",renderPlans);
  $("premiumPlans").addEventListener("click",e=>{const b=e.target.closest("[data-premium-plan]");if(!b)return;selectedPlan=b.dataset.premiumPlan;renderPlans();});
  $("premiumApplicationForm").addEventListener("submit",async e=>{
    e.preventDefault();
    if(!currentUser){$("premiumApplicationMessage").textContent="Please sign in first.";return;}
    const button=$("premiumSubmit");button.disabled=true;
    try{
      const existing=await db.collection("verificationRequests").doc(currentUser.uid).get();
      if(existing.exists&&["awaiting_payment","approved"].includes(existing.data().status))throw new Error("You already have an active verification application.");
      const country=$("premiumCountry").value,data=prices[country],reason=$("premiumReason").value.trim();
      if(reason.length<20)throw new Error("Please explain your request in at least 20 characters.");
      const payload={uid:currentUser.uid,username:currentProfile?.username||"",displayName:currentProfile?.displayName||currentUser.displayName||"Connect Social member",plan:selectedPlan,currency:data.currency,country,price:data.plans[selectedPlan],applicationType:$("premiumType").value,publicLink:$("premiumPublicLink").value.trim().slice(0,300),reason:reason.slice(0,800),status:"awaiting_payment",paymentStatus:"not_connected",createdAt:firebase.firestore.FieldValue.serverTimestamp()};
      await db.collection("verificationRequests").doc(currentUser.uid).set(payload);
      $("premiumApplicationMessage").textContent="Application saved. No payment was taken. It will remain on hold until secure checkout is connected.";
      setStatus("Application received — awaiting secure payment setup.");
      $("premiumApplicationForm").reset();button.disabled=true;
    }catch(err){$("premiumApplicationMessage").textContent=err.message||"Could not submit your application.";button.disabled=false;}
  });
  auth.onAuthStateChanged(loadState);
  renderPlans();
})();
