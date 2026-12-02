import { initializeApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBkQM8o4LWSqobxt54_am47Vu16VIbqvuY",
  authDomain: "my-notes-d1f19.firebaseapp.com",
  projectId: "my-notes-d1f19",
  storageBucket: "my-notes-d1f19.firebasestorage.app",
  messagingSenderId: "1002720107398",
  appId: "1:1002720107398:web:a7191ae6a620e0eab22a07",
  measurementId: "G-DGQ81LVGP4"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, "sem3-battle");

// Ensure one-time sign-in persists across browser sessions.
const persistenceReady = setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Auth persistence fallback:", err);
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export async function signInWithGoogle() {
  await persistenceReady;
  const result = await signInWithPopup(auth, googleProvider);
  await syncUserProfile(result.user);
  return result.user;
}

export async function signInWithEmail(email, password) {
  await persistenceReady;
  const result = await signInWithEmailAndPassword(auth, email, password);
  await syncUserProfile(result.user);
  return result.user;
}

export async function signUpWithEmail(email, password, displayName) {
  await persistenceReady;
  const result = await createUserWithEmailAndPassword(auth, email, password);
  const trimmedName = (displayName || "").trim();
  if (trimmedName) {
    await updateProfile(result.user, { displayName: trimmedName });
  }
  await syncUserProfile(result.user);
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function syncUserProfile(user) {
  if (!user) return;
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);
  const profileFields = {
    email: user.email || null,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    lastLoginAt: serverTimestamp()
  };
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      ...profileFields,
      createdAt: serverTimestamp()
    });
  } else {
    await updateDoc(userRef, profileFields);
  }
}

export async function loadSubjectProgress(uid, subject) {
  if (!uid || !subject) return null;
  const progressRef = doc(db, "users", uid, "progress", subject);
  const snap = await getDoc(progressRef);
  if (!snap.exists()) return {};
  const data = snap.data();
  return data && typeof data.got === "object" && data.got !== null ? data.got : {};
}

export async function saveSubjectProgress(uid, subject, got) {
  if (!uid || !subject) return;
  const progressRef = doc(db, "users", uid, "progress", subject);
  const cleanGot = {};
  if (got && typeof got === "object") {
    for (const [k, v] of Object.entries(got)) {
      if (v) cleanGot[k] = 1;
    }
  }
  await setDoc(progressRef, {
    got: cleanGot,
    updatedAt: serverTimestamp()
  });
}

function formatAuthError(err) {
  const code = err && err.code ? err.code : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/popup-closed-by-user":
      return "Google sign-in popup was closed before finishing.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Auth settings.";
    default:
      return (err && err.message) || "Authentication failed. Please try again.";
  }
}

function injectAuthStyles() {
  if (document.getElementById("fb-auth-styles")) return;
  const style = document.createElement("style");
  style.id = "fb-auth-styles";
  style.textContent = `
    .fb-auth-slot { display: inline-flex; align-items: center; gap: 8px; }
    .fb-user-pill {
      display: inline-flex; align-items: center; gap: 8px;
      height: 38px; padding: 0 12px 0 6px; border-radius: 999px;
      font-size: 13px; font-weight: 600; border: 1px solid currentColor;
      max-width: 220px;
    }
    .fb-user-pill.dark { background: rgba(217,245,138,.08); color: #f4f7f1; border-color: rgba(220,245,210,.22); }
    .fb-user-pill.light { background: #fff; color: #183d32; border-color: #cbd5c8; }
    .fb-avatar {
      width: 26px; height: 26px; border-radius: 50%; object-fit: cover;
      background: #164b3a; color: #d9f58a; display: grid; place-items: center;
      font-size: 12px; font-weight: 700; flex: none;
    }
    .fb-uname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fb-btn {
      height: 38px; padding: 0 16px; border-radius: 11px; font-size: 13px; font-weight: 700;
      cursor: pointer; border: 1px solid transparent; font-family: inherit;
      display: inline-flex; align-items: center; gap: 8px; transition: opacity .15s, transform .15s;
    }
    .fb-btn:hover { opacity: .92; }
    .fb-btn.primary-dark { background: #d9f58a; color: #080b0c; }
    .fb-btn.ghost-dark { background: transparent; color: #aab6ae; border-color: rgba(220,245,210,.2); }
    .fb-btn.primary-light { background: #164b3a; color: #fff; }
    .fb-btn.ghost-light { background: transparent; color: #183d32; border-color: #cbd5c8; }
    .fb-modal-backdrop {
      position: fixed; inset: 0; z-index: 9999; background: rgba(8, 11, 12, .72);
      backdrop-filter: blur(6px); display: none; place-items: center; padding: 16px;
    }
    .fb-modal-backdrop[data-open="true"] { display: grid; }
    .fb-modal {
      width: min(420px, 100%); background: #101617; color: #f4f7f1;
      border: 1px solid rgba(220,245,210,.18); border-radius: 22px; padding: 26px;
      box-shadow: 0 24px 80px rgba(0,0,0,.55); font-family: 'DM Sans', system-ui, sans-serif;
      position: relative;
    }
    .fb-modal-close {
      position: absolute; top: 16px; right: 16px; width: 32px; height: 32px;
      border-radius: 50%; border: 1px solid rgba(220,245,210,.18); background: transparent;
      color: #aab6ae; font-size: 18px; cursor: pointer; display: grid; place-items: center;
    }
    .fb-modal h2 { margin: 0 0 6px; font-size: 22px; font-weight: 700; letter-spacing: -.02em; }
    .fb-modal .fb-sub { margin: 0 0 18px; font-size: 13px; color: #9aa7a0; line-height: 1.5; }
    .fb-google-btn {
      width: 100%; height: 44px; border-radius: 12px; border: 1px solid rgba(220,245,210,.22);
      background: #f4f7f1; color: #080b0c; font-weight: 700; font-size: 14px;
      display: flex; align-items: center; justify-content: center; gap: 10px;
      cursor: pointer; font-family: inherit;
    }
    .fb-divider {
      display: flex; align-items: center; gap: 12px; margin: 16px 0;
      color: #748179; font-size: 11px; letter-spacing: .12em; text-transform: uppercase;
    }
    .fb-divider::before, .fb-divider::after {
      content: ""; flex: 1; height: 1px; background: rgba(220,245,210,.14);
    }
    .fb-tabs {
      display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
      background: #080b0c; padding: 4px; border-radius: 12px; margin-bottom: 14px;
    }
    .fb-tabs button {
      height: 34px; border: 0; border-radius: 9px; background: transparent;
      color: #9aa7a0; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit;
    }
    .fb-tabs button[aria-selected="true"] { background: #164b3a; color: #d9f58a; }
    .fb-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
    .fb-field label { font-size: 12px; font-weight: 600; color: #c3d1c7; }
    .fb-field input {
      height: 42px; border-radius: 11px; border: 1px solid rgba(220,245,210,.18);
      background: #080b0c; color: #f4f7f1; padding: 0 13px; font-size: 14px; font-family: inherit;
    }
    .fb-submit {
      width: 100%; height: 44px; border-radius: 12px; border: 0;
      background: #d9f58a; color: #080b0c; font-weight: 700; font-size: 14px;
      cursor: pointer; font-family: inherit; margin-top: 4px;
    }
    .fb-submit:disabled, .fb-google-btn:disabled { opacity: .6; cursor: wait; }
    .fb-err {
      margin-top: 12px; padding: 10px 12px; border-radius: 10px;
      background: rgba(255, 107, 107, .14); border: 1px solid rgba(255, 107, 107, .35);
      color: #ffb3b3; font-size: 13px; display: none;
    }
    .fb-err[data-show="true"] { display: block; }
    .fb-gate {
      position: fixed; inset: 0; z-index: 9000;
      background: rgba(8, 11, 12, .82); backdrop-filter: blur(10px);
      display: none; place-items: center; padding: 20px;
      font-family: 'DM Sans', system-ui, sans-serif;
    }
    .fb-gate[data-locked="true"] { display: grid; }
    .fb-gate-card {
      width: min(420px, 100%); background: #101617; color: #f4f7f1;
      border: 1px solid rgba(220,245,210,.2); border-radius: 22px; padding: 30px;
      text-align: center; box-shadow: 0 24px 80px rgba(0,0,0,.55);
    }
    .fb-gate-card h2 { margin: 0 0 8px; font-size: 24px; font-weight: 700; }
    .fb-gate-card p { margin: 0 0 22px; font-size: 14px; color: #9aa7a0; line-height: 1.6; }
    .fb-gate-actions { display: flex; flex-direction: column; gap: 10px; }
    .fb-gate-back {
      color: #9aa7a0; font-size: 13px; text-decoration: none; margin-top: 6px;
      display: inline-block;
    }
    .fb-gate-back:hover { color: #d9f58a; }
  `;
  document.head.appendChild(style);
}

export function mountAuthUI({ mountEl, theme = "dark", requireAuth = false, onUserChange, onModalClose } = {}) {
  injectAuthStyles();

  const slot = document.createElement("div");
  slot.className = "fb-auth-slot";
  if (mountEl) mountEl.appendChild(slot);

  const backdrop = document.createElement("div");
  backdrop.className = "fb-modal-backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "fb-modal-title");
  backdrop.innerHTML = `
    <div class="fb-modal">
      <button type="button" class="fb-modal-close" aria-label="Close sign-in dialog">&times;</button>
      <h2 id="fb-modal-title">Sign in once, sync everywhere</h2>
      <p class="fb-sub">Save your Zoology &amp; Botany PYQ progress to your account across devices.</p>
      <button type="button" class="fb-google-btn" id="fb-google-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
        </svg>
        Continue with Google
      </button>
      <div class="fb-divider">or with email</div>
      <div class="fb-tabs" role="tablist">
        <button type="button" role="tab" id="fb-tab-in" aria-selected="true">Sign in</button>
        <button type="button" role="tab" id="fb-tab-up" aria-selected="false">Create account</button>
      </div>
      <form id="fb-email-form">
        <div class="fb-field" id="fb-name-wrap" style="display:none">
          <label for="fb-name">Name</label>
          <input id="fb-name" type="text" autocomplete="name" placeholder="Your name">
        </div>
        <div class="fb-field">
          <label for="fb-email">Email</label>
          <input id="fb-email" type="email" autocomplete="email" required placeholder="you@example.com">
        </div>
        <div class="fb-field">
          <label for="fb-pass">Password</label>
          <input id="fb-pass" type="password" autocomplete="current-password" required minlength="6" placeholder="At least 6 characters">
        </div>
        <button type="submit" class="fb-submit" id="fb-submit-btn">Sign in with Email</button>
      </form>
      <div class="fb-err" id="fb-err" role="alert"></div>
    </div>
  `;
  document.body.appendChild(backdrop);

  let mode = "in";
  const closeBtn = backdrop.querySelector(".fb-modal-close");
  const googleBtn = backdrop.querySelector("#fb-google-btn");
  const tabIn = backdrop.querySelector("#fb-tab-in");
  const tabUp = backdrop.querySelector("#fb-tab-up");
  const nameWrap = backdrop.querySelector("#fb-name-wrap");
  const nameInput = backdrop.querySelector("#fb-name");
  const emailInput = backdrop.querySelector("#fb-email");
  const passInput = backdrop.querySelector("#fb-pass");
  const submitBtn = backdrop.querySelector("#fb-submit-btn");
  const form = backdrop.querySelector("#fb-email-form");
  const errBox = backdrop.querySelector("#fb-err");

  function setError(msg) {
    errBox.textContent = msg || "";
    errBox.setAttribute("data-show", msg ? "true" : "false");
  }

  function setBusy(busy) {
    googleBtn.disabled = busy;
    submitBtn.disabled = busy;
  }

  function setMode(next) {
    mode = next;
    const isUp = mode === "up";
    tabIn.setAttribute("aria-selected", String(!isUp));
    tabUp.setAttribute("aria-selected", String(isUp));
    nameWrap.style.display = isUp ? "flex" : "none";
    passInput.autocomplete = isUp ? "new-password" : "current-password";
    submitBtn.textContent = isUp ? "Create Account" : "Sign in with Email";
    setError("");
  }

  function openModal() {
    setError("");
    backdrop.setAttribute("data-open", "true");
    emailInput.focus();
  }

  function closeModal(dismissed = false) {
    backdrop.setAttribute("data-open", "false");
    if (dismissed && typeof onModalClose === "function") onModalClose();
  }

  let gate = null;
  if (requireAuth) {
    gate = document.createElement("div");
    gate.className = "fb-gate";
    gate.setAttribute("data-locked", "true");
    gate.innerHTML = `
      <div class="fb-gate-card">
        <h2>Sign in required</h2>
        <p>Sign in once with Google or Email to unlock this battle arena and sync your PYQ progress.</p>
        <div class="fb-gate-actions">
          <button type="button" class="fb-submit" id="fb-gate-signin">Sign in to continue</button>
          <a class="fb-gate-back" href="index.html">&larr; Back to arena selection</a>
        </div>
      </div>
    `;
    document.body.appendChild(gate);
    gate.querySelector("#fb-gate-signin").addEventListener("click", openModal);
  }

  closeBtn.addEventListener("click", () => closeModal(true));
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal(true);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop.getAttribute("data-open") === "true") closeModal(true);
  });

  tabIn.addEventListener("click", () => setMode("in"));
  tabUp.addEventListener("click", () => setMode("up"));

  googleBtn.addEventListener("click", async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
      closeModal();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const email = emailInput.value.trim();
      const pass = passInput.value;
      if (mode === "up") {
        await signUpWithEmail(email, pass, nameInput.value);
      } else {
        await signInWithEmail(email, pass);
      }
      closeModal();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  });

  function renderSlot(user) {
    slot.innerHTML = "";
    if (user) {
      const pill = document.createElement("div");
      pill.className = `fb-user-pill ${theme}`;
      const label = user.displayName || user.email || "Signed in";
      const avatar = user.photoURL
        ? `<img class="fb-avatar" src="${user.photoURL}" alt="">`
        : `<span class="fb-avatar" aria-hidden="true">${label.charAt(0).toUpperCase()}</span>`;
      pill.innerHTML = `${avatar}<span class="fb-uname"></span>`;
      pill.querySelector(".fb-uname").textContent = label;

      const outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.className = `fb-btn ghost-${theme}`;
      outBtn.textContent = "Sign out";
      outBtn.addEventListener("click", () => signOutUser());

      slot.appendChild(pill);
      slot.appendChild(outBtn);
    } else {
      const inBtn = document.createElement("button");
      inBtn.type = "button";
      inBtn.className = `fb-btn primary-${theme}`;
      inBtn.textContent = "Sign in";
      inBtn.addEventListener("click", openModal);
      slot.appendChild(inBtn);
    }
  }

  subscribeAuth(async (user) => {
    renderSlot(user);
    if (gate) {
      gate.setAttribute("data-locked", user ? "false" : "true");
      if (!user && backdrop.getAttribute("data-open") !== "true") {
        openModal();
      }
    }
    if (user) {
      try {
        await syncUserProfile(user);
      } catch (err) {
        console.warn("Could not sync user profile to Firestore:", err);
      }
    }
    if (typeof onUserChange === "function") {
      onUserChange(user);
    }
  });

  return { openModal, closeModal };
}
