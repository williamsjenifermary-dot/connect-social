// Connect Social Premium verification applications. No payment is collected until a secure provider is connected.
(() => {
  const auth=firebase.auth(), db=firebase.firestore();
  const $=id=>document.getElementById(id);
  const prices={
    NG:{currency:"NGN",plans:{weekly:"₦1,000",monthly:"₦3,000",yearly:"₦25,000"}},
    US:{currency:"USD",plans:{weekly:"$2.99",monthly:"$7.99",yearly:"$69.99"}},
    GB:{currency:"GBP",plans:{weekly:"£2.49",monthly:"£6.49",yearly:"£59.99"}}
  };
  let selectedPlan="monthly", currentUser=null, currentProfile=null, stateLoaded=false;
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
    const data=prices[$("premiumCountry").value]||prices.NG;
    $("premiumPlans").innerHTML=[["weekly","Weekly","7 days"],["monthly","Monthly","30 days"],["yearly","Yearly","365 days"]].map(([id,label,duration])=>'<button type="button" class="premium-plan" data-premium-plan="'+id+'" aria-pressed="'+(selectedPlan===id)+'"><span><strong>'+label+'</strong><small>'+duration+'</small></span><b class="premium-plan-price">'+data.plans[id]+'</b></button>').join("");
  }
  async function checkPaymentTestService(){
    const status=$("premiumTestServiceStatus");
    if(!status)return;
    status.textContent="Checking secure test service…";
    try{
      const response=await fetch("https://connect-social-payments-test.williamsjenifermary.workers.dev/health",{method:"GET"});
      if(!response.ok)throw new Error("Service unavailable");
      const result=await response.json();
      if(result.success===true&&result.mode==="TEST_ONLY"){
        status.textContent="Test service connected. No real payments are enabled.";
      }else{
        throw new Error("Unexpected test service response");
      }
    }catch(_){
      status.textContent="Test service could not be reached. Applications remain on hold.";
    }
  }
  async function runTestCheckoutPreview(){
    const button=$("premiumTestCheckout"), status=$("premiumTestCheckoutStatus");
    if(!button||!status)return;
    const country=$("premiumCountry").value, data=prices[country];
    if(!data){status.textContent="Choose a valid country and plan.";return;}
    button.disabled=true;
    status.textContent="Running test checkout preview…";
    try{
      const response=await fetch("https://connect-social-payments-test.williamsjenifermary.workers.dev/checkout",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({mode:"TEST_ONLY",plan:selectedPlan,country,currency:data.currency,displayedPrice:data.plans[selectedPlan]})
      });
      if(!response.ok)throw new Error("Test service unavailable");
      const result=await response.json();
      if(result.mode==="TEST_ONLY"&&result.paid===false){
        status.textContent="Test completed: no payment was made or verified. Your application remains on hold.";
      }else{
        throw new Error("Unexpected test service response");
      }
    }catch(_){
      status.textContent="Test checkout could not be completed. No payment was made; your application remains on hold.";
    }finally{
      button.disabled=false;
    }
  }
  function setStatus(text){$("premiumCurrentStatus").textContent=text;}
  function setFormMessage(text){$("premiumApplicationMessage").textContent=text;}
  function showSubmittedNotice(show){
    const notice=$("premiumSuccessNotice"), rejected=$("premiumRejectedNotice"), formCard=$("premiumApplicationCard");
    if(notice)notice.classList.toggle("hidden",!show);
    if(rejected)rejected.classList.add("hidden");
    if(formCard)formCard.classList.toggle("hidden",show);
  }
  function showRejectedNotice(){
    const notice=$("premiumSuccessNotice"), rejected=$("premiumRejectedNotice"), formCard=$("premiumApplicationCard");
    if(notice)notice.classList.add("hidden");
    if(rejected)rejected.classList.remove("hidden");
    if(formCard)formCard.classList.add("hidden");
  }
  async function loadState(user){
    currentUser=user; stateLoaded=false; $("premiumSubmit").disabled=true; showSubmittedNotice(false);
    if(!user){setStatus("Sign in to apply for Premium verification.");setFormMessage("Please sign in to submit an application.");return;}
    try{
      const [profileSnap,requestSnap]=await Promise.all([db.collection("users").doc(user.uid).get(),db.collection("verificationRequests").doc(user.uid).get()]);
      currentProfile=profileSnap.exists?profileSnap.data():{};
      stateLoaded=true;
      if(currentProfile.verified===true){setStatus("Your profile is verified. Your blue badge is active.");setFormMessage("Your account is already verified.");return;}
      if(requestSnap.exists){
        const r=requestSnap.data();
        if(r.status==="awaiting_payment"){
          showSubmittedNotice(true);
          setStatus("Application received — awaiting secure payment setup.");
          setFormMessage("");
        }else if(r.status==="rejected"){
          showRejectedNotice();
          setStatus("Your previous application was rejected.");
          setFormMessage("");
        }else{
          setStatus("Your application status: "+(r.status||"submitted")+".");
          setFormMessage("An application already exists for your account. You do not need to submit another one.");
        }
        return;
      }
      setStatus("No application submitted yet.");
      setFormMessage("");
      $("premiumSubmit").disabled=false;
    }catch(err){
      setStatus("Could not load Premium status: "+err.message);
      setFormMessage("We could not check your application status. Refresh the page and try again.");
    }
  }
  function cleanPublicLink(raw){
    let value=String(raw||"").trim();
    if(!value)return "";
    if(!/^https?:\/\//i.test(value))value="https://"+value;
    let parsed;
    try{parsed=new URL(value);}catch(_){throw new Error("Please enter a valid website or social profile link, or leave this field empty.");}
    if(!["http:","https:"].includes(parsed.protocol))throw new Error("Please use a normal website link beginning with https://, or leave this field empty.");
    return parsed.href.slice(0,300);
  }
  $("premiumTestCheckout").addEventListener("click",runTestCheckoutPreview);
  $("premiumCountry").value=detectCountry();
  $("premiumCountry").addEventListener("change",renderPlans);
  $("premiumPlans").addEventListener("click",e=>{const b=e.target.closest("[data-premium-plan]");if(!b)return;selectedPlan=b.dataset.premiumPlan;renderPlans();});
  $("premiumApplicationForm").addEventListener("submit",async e=>{
    e.preventDefault();
    if(!currentUser){setFormMessage("Please sign in first.");return;}
    if(!stateLoaded){setFormMessage("Please wait while we check your application status.");return;}
    const button=$("premiumSubmit");button.disabled=true;setFormMessage("Submitting your application…");
    try{
      const requestRef=db.collection("verificationRequests").doc(currentUser.uid);
      const existing=await requestRef.get();
      if(existing.exists)throw new Error("An application already exists for your account. Check the status above or contact Connect Support.");
      const country=$("premiumCountry").value,data=prices[country];
      if(!data)throw new Error("Please select a valid country.");
      const publicLink=cleanPublicLink($("premiumPublicLink").value);
      const reason=$("premiumReason").value.trim();
      const payload={uid:currentUser.uid,username:currentProfile?.username||"",displayName:currentProfile?.displayName||currentUser.displayName||"Connect Social member",plan:selectedPlan,currency:data.currency,country,price:data.plans[selectedPlan],applicationType:$("premiumType").value,publicLink,reason:reason.slice(0,800),status:"awaiting_payment",paymentStatus:"not_connected",createdAt:firebase.firestore.FieldValue.serverTimestamp()};
      await requestRef.set(payload);
      showSubmittedNotice(true);
      setFormMessage("");
      setStatus("Application received — awaiting secure payment setup.");
      $("premiumApplicationForm").reset();
      button.disabled=true;
    }catch(err){
      setFormMessage(err.message||"Could not submit your application. Please try again.");
      button.disabled=false;
    }
  });
  auth.onAuthStateChanged(loadState);
  renderPlans();
  checkPaymentTestService();
})();