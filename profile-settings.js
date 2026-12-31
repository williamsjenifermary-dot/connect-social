// Connect Social profile settings
(() => {
  const byId = id => document.getElementById(id);
  const message = (id, value) => { const el = byId(id); if (el) el.textContent = value; };

  document.querySelectorAll("[data-profile-tab]").forEach(button => {
    button.addEventListener("click", () => {
      const target = button.dataset.profileTab;
      document.querySelectorAll("[data-profile-tab]").forEach(item => item.classList.toggle("active", item === button));
      document.querySelectorAll("[data-profile-panel]").forEach(panel => panel.classList.toggle("hidden", panel.dataset.profilePanel !== target));
      if (target === "preview") updatePreview();
    });
  });

  const originalRenderProfile = renderProfile;
  renderProfile = function () {
    originalRenderProfile();
    if (!profile) return;
    byId("profileUsername").value = profile.username || "";
    byId("profileLocation").value = profile.location || "";
    byId("profileWebsite").value = profile.website || "";
    byId("profileGender").value = profile.gender || "unspecified";
    setupProfileCountryPicker();
    setProfileCountryValue(profile.country || "");
    byId("profileShowAge").checked = profile.showAgePublicly === true;
    byId("profileShowLocation").checked = profile.showLocationPublicly !== false;
    db.collection("users").doc(me.uid).collection("private").doc("details").get().then(s => {
      if (s.exists) byId("profileAge").value = s.data().age || "";
    }).catch(err => console.warn("Could not load private age setting:", err));
    byId("accountEmail").textContent = me && me.email ? me.email : "Phone sign-in account";
    byId("showOnlineToggle").checked = profile.showOnlineStatus !== false;
    byId("showCountryPubliclyToggle").checked = profile.showCountryPublicly !== false;
    byId("bioCount").textContent = (profile.bio || "").length + " / 160";
    updatePreview();
  };

  function setProfileCountryValue(country) {
    const source = byId("signupCountry");
    const option = source ? [...source.options].find(item => item.value === country) : null;
    if (source) source.value = option ? option.value : "";
    byId("profileCountryValue").textContent = option ? option.textContent : (country || "Select your country");
    byId("profileCountryList")?.querySelectorAll(".country-picker-option").forEach(button => button.setAttribute("aria-selected", String(button.dataset.country === country)));
  }

  function filterProfileCountries(query) {
    const normalized = String(query || "").trim().toLowerCase();
    let count = 0;
    byId("profileCountryList").querySelectorAll(".country-picker-option").forEach(button => {
      const match = button.textContent.toLowerCase().includes(normalized);
      button.hidden = !match;
      if (match) count++;
    });
    byId("profileCountryEmpty").classList.toggle("hidden", count > 0);
  }

  function setupProfileCountryPicker() {
    const source = byId("signupCountry"), list = byId("profileCountryList");
    if (!source || !list || list.dataset.ready === "true") return;
    [...source.options].filter(option => option.value).forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "country-picker-option";
      button.textContent = option.textContent;
      button.dataset.country = option.value;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", "false");
      button.addEventListener("click", () => {
        setProfileCountryValue(option.value);
        byId("profileCountryPanel").classList.add("hidden");
        byId("profileCountryTrigger").setAttribute("aria-expanded", "false");
        updatePreview();
      });
      list.appendChild(button);
    });
    list.dataset.ready = "true";
    byId("profileCountryTrigger").addEventListener("click", () => {
      const panel = byId("profileCountryPanel"), opening = panel.classList.contains("hidden");
      panel.classList.toggle("hidden", !opening);
      byId("profileCountryTrigger").setAttribute("aria-expanded", String(opening));
      if (opening) {
        byId("profileCountrySearch").value = "";
        filterProfileCountries("");
        byId("profileCountrySearch").focus();
      }
    });
    byId("profileCountrySearch").addEventListener("input", event => filterProfileCountries(event.target.value));
    byId("profileCountrySearch").addEventListener("keydown", event => {
      if (event.key === "Escape") {
        byId("profileCountryPanel").classList.add("hidden");
        byId("profileCountryTrigger").setAttribute("aria-expanded", "false");
      }
      if (event.key === "Enter") {
        event.preventDefault();
        byId("profileCountryList").querySelector(".country-picker-option:not([hidden])")?.click();
      }
    });
    document.addEventListener("click", event => {
      if (!event.target.closest(".profile-country-field")) {
        byId("profileCountryPanel").classList.add("hidden");
        byId("profileCountryTrigger").setAttribute("aria-expanded", "false");
      }
    });
  }

  function updatePreview() {
    if (!profile) return;
       const coverPreview = byId("coverPhotoPreview");
    if (coverPreview) {
      coverPreview.innerHTML = profile.coverPhotoURL
        ? '<img src="' + esc(profile.coverPhotoURL) + '" alt="Cover photo">'
        : "No cover photo selected";
    } 
    const username = (byId("profileUsername").value || profile.username || "").trim();
    const displayName = (byId("displayName").value || profile.displayName || username).trim();
    const bio = byId("bioInput").value || profile.bio || "";
    const countryLabel = byId("profileCountryValue")?.textContent || "";
    const country = countryLabel === "Select your country" ? "" : countryLabel;
    byId("previewName").textContent = displayName || username;
    byId("previewUsername").textContent = username ? "@" + username : "";
    byId("previewCountry").textContent = country && profile.showCountryPublicly !== false ? "📍 " + country : "";
    byId("previewBio").textContent = bio || "No bio yet.";
    byId("previewAvatar").innerHTML = profile.photoURL
      ? '<img src="' + esc(profile.photoURL) + '" alt="Profile picture">'
      : esc(initials(displayName || username));
  }

  ["profileUsername", "displayName", "bioInput"].forEach(id => {
    byId(id).addEventListener("input", () => {
      if (id === "bioInput") byId("bioCount").textContent = byId(id).value.length + " / 160";
      updatePreview();
    });
  });

  byId("avatarInput").addEventListener("change", () => {
    const file = byId("avatarInput").files[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 3 * 1024 * 1024) {
      message("profileSaveMessage", "Choose an image under 3 MB.");
      byId("avatarInput").value = "";
      byId("coverPhotoInput").value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      byId("profileAvatar").innerHTML = '<img src="' + reader.result + '" alt="Profile picture">';
      byId("previewAvatar").innerHTML = '<img src="' + reader.result + '" alt="Profile picture">';
    };
    reader.readAsDataURL(file);
  });
byId("coverPhotoInput").addEventListener("change", () => {
  const file = byId("coverPhotoInput").files[0];
  if (!file) return;

  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    message("profileSaveMessage", "Choose a cover photo under 5 MB.");
    byId("coverPhotoInput").value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    byId("coverPhotoPreview").innerHTML =
      '<img src="' + reader.result + '" alt="Cover photo">';
  };
  reader.readAsDataURL(file);
});
  function compressAvatar(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith("image/") || file.size > 3 * 1024 * 1024) {
        reject(new Error("Choose an image under 3 MB."));
        return;
      }
      const imageUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 640 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(imageUrl);
        canvas.toBlob(blob => {
          if (blob) resolve(blob);
          else reject(new Error("Could not prepare that picture. Try another image."));
        }, "image/jpeg", 0.78);
      };
      img.onerror = () => {
        URL.revokeObjectURL(imageUrl);
        reject(new Error("Could not open that picture. Try another image."));
      };
      img.src = imageUrl;
    });
  }
function compressCover(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      reject(new Error("Choose a cover photo under 5 MB."));
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(imageUrl);

      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("Could not prepare the cover photo."));
      }, "image/jpeg", 0.8);
    };

    img.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error("Could not open that cover photo."));
    };

    img.src = imageUrl;
  });
}
  byId("saveProfile").addEventListener("click", async () => {
    if (!me || !profile) return;
    const button = byId("saveProfile");
    button.disabled = true;
    try {
      message("profileSaveMessage", "Checking your username…");
      const username = cleanName(byId("profileUsername").value);
      if (username.length < 2) throw new Error("Username must contain at least 2 valid characters.");
      const displayName = byId("displayName").value.trim().slice(0, 40) || username;
      const bio = byId("bioInput").value.trim().slice(0, 160);
      const location = byId("profileLocation").value.trim().slice(0, 100);
      const website = byId("profileWebsite").value.trim().slice(0, 200);
      const gender = byId("profileGender").value;
      const countryLabel = byId("profileCountryValue").textContent.trim();
      const country = byId("signupCountry")?.value || (countryLabel === "Select your country" ? "" : countryLabel);
      const age = Number(byId("profileAge").value);
      const showAgePublicly = byId("profileShowAge").checked;
      const showLocationPublicly = byId("profileShowLocation").checked;
      if (!["male", "female", "unspecified"].includes(gender)) throw new Error("Choose a gender option.");
      if (!Number.isInteger(age) || age < 13 || age > 120) throw new Error("Enter a valid age (13–120).");

      if (username !== cleanName(profile.username || "")) {
        const existing = await db.collection("users").where("usernameLower", "==", username).limit(1).get();
        if (!existing.empty && existing.docs[0].id !== me.uid) {
          throw new Error("That username is already taken. Try another one.");
        }
      }

      let photoURL = profile.photoURL || "";
      let coverPhotoURL = profile.coverPhotoURL || "";
      const file = byId("avatarInput").files[0];
      if (file) {
        message("profileSaveMessage", "Preparing your profile picture…");
        const compressed = await compressAvatar(file);
        const formData = new FormData();
formData.append("file", compressed);
formData.append("upload_preset", "connect_social_profiles");

message("profileSaveMessage", "Uploading profile picture…");

const response = await fetch(
  "https://api.cloudinary.com/v1_1/tyrhv2pu/image/upload",
  {
    method: "POST",
    body: formData
  }
);

const result = await response.json();

if (!response.ok) {
  throw new Error(result.error?.message || "Profile picture upload failed.");
}

photoURL = result.secure_url;
      }
const coverFile = byId("coverPhotoInput").files[0];

if (coverFile) {
  message("profileSaveMessage", "Preparing your cover photo…");
  const compressedCover = await compressCover(coverFile);

  const coverFormData = new FormData();
  coverFormData.append("file", compressedCover);
  coverFormData.append("upload_preset", "connect_social_profiles");

  message("profileSaveMessage", "Uploading cover photo…");

  const coverResponse = await fetch(
    "https://api.cloudinary.com/v1_1/tyrhv2pu/image/upload",
    {
      method: "POST",
      body: coverFormData
    }
  );

  const coverResult = await coverResponse.json();

  if (!coverResponse.ok) {
    throw new Error(coverResult.error?.message || "Cover photo upload failed.");
  }

  coverPhotoURL = coverResult.secure_url;
}
      message("profileSaveMessage", "Saving your profile details…");
      await db.collection("users").doc(me.uid).set({
        username,
        usernameLower: username,
        displayName,
        bio,
        location,
        showLocationPublicly,
        website,
        gender,
        country,
        showAgePublicly,
        age: showAgePublicly ? age : firebase.firestore.FieldValue.delete(),
        photoURL,
        coverPhotoURL
      }, { merge: true });

      await db.collection("users").doc(me.uid).collection("private").doc("details").set({age}, {merge:true});
      message("profileSaveMessage", "Updating your account…");
      await me.updateProfile({ displayName });
      profile = { ...profile, username, displayName, bio, location, showLocationPublicly, website, photoURL, coverPhotoURL, gender, country, showAgePublicly, age: showAgePublicly ? age : undefined };
      byId("avatarInput").value = "";
      renderProfile();
      message("profileSaveMessage", "Your profile has been saved.");
    } catch (error) {
      console.error("Profile save failed:", error);
      message("profileSaveMessage", error.message || "Could not save your profile. Please try again.");
    } finally {
      button.disabled = false;
    }
  });

  byId("resetPasswordBtn").addEventListener("click", async () => {
    if (!me || !me.email) {
      message("accountMessage", "This account uses phone sign-in and has no email address for password reset.");
      return;
    }
    try {
      await auth.sendPasswordResetEmail(me.email);
      message("accountMessage", "Password reset email sent. Check your inbox and spam folder.");
    } catch (error) {
      message("accountMessage", error.message || "Could not send the reset email.");
    }
  });

  byId("savePrivacy").addEventListener("click", async () => {
    if (!me || !profile) return;
    const showOnlineStatus = byId("showOnlineToggle").checked;
    const showCountryPublicly = byId("showCountryPubliclyToggle").checked;
    const countryLabel = byId("profileCountryValue")?.textContent?.trim() || "";
    const country = byId("signupCountry")?.value || (countryLabel === "Select your country" ? (profile.country || "") : countryLabel);
    try {
      await db.collection("users").doc(me.uid).set({
        showOnlineStatus,
        showCountryPublicly,
        country,
        online: showOnlineStatus ? true : false
      }, { merge: true });
      profile = { ...profile, showOnlineStatus, showCountryPublicly, country, online: showOnlineStatus };
      updatePreview();
      message("privacyMessage", "Privacy setting and country visibility saved.");
    } catch (error) {
      message("privacyMessage", error.message || "Could not save this setting.");
    }
  });

  // Respect the member's online-status preference when updating presence.
  presence = async function (online) {
    if (!me) return;
    const visible = !profile || profile.showOnlineStatus !== false;
    await db.collection("users").doc(me.uid).set({
      online: !!online && visible,
      lastSeen: serverTime()
    }, { merge: true });
  };
})();
