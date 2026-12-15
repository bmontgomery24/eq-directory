// Elders Quorum · Skills & Networking — live version
// Static site, no build step. Firebase modular SDK is loaded from the gstatic CDN
// only after firebase-config.js has real values, so an unconfigured copy simply
// shows the "Almost ready" screen.

import { firebaseConfig, APP_SHARE_URL, FIREBASE_SDK_VERSION } from "./firebase-config.js";

const HELP = ["Hiring Manager", "Referrals", "Resume Review", "Mentoring", "Trades & Side Work"];
const WORK = "Looking for Work";
const INDUSTRIES = ["Construction & Millwork", "Software & Tech", "Healthcare", "Finance & Insurance", "Sales", "Electrical & Trades", "Real Estate", "Small Business & Auto", "Education & Coaching", "Engineering", "Marketing & Design", "Operations & Supply Chain", "Other"];
const COLORS = ["#1B365D", "#0F766E", "#7C3AED", "#B45309", "#BE123C", "#0369A1", "#4D7C0F", "#475569"];
const EMAIL_KEY = "eqdir_emailForSignIn";
const SDK = "https://www.gstatic.com/firebasejs/" + (FIREBASE_SDK_VERSION || "12.7.0") + "/";
const QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js";

// ---------- tiny helpers ----------
function $(id) { return document.getElementById(id); }
function closestEl(node, sel) {
  while (node && node.nodeType !== 1) node = node.parentNode;
  if (!node) return null;
  if (node.closest) return node.closest(sel);
  var m = node.matches || node.webkitMatchesSelector;
  while (node && node.nodeType === 1) { if (m && m.call(node, sel)) return node; node = node.parentNode; }
  return null;
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function initials(n) { var p = String(n || "").replace(/^(Brother|Bro\.?|Elder)\s+/i, "").trim().split(/\s+/); return (((p[0] || "?")[0]) + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function color(n) { n = String(n || ""); var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }
function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("show"); }, 2800); }
function normEmail(e) { return String(e || "").trim().toLowerCase(); }
function validEmail(e) { return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(e) && e.length <= 254; }
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
function arr(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : []; }
function str(v) { return typeof v === "string" ? v : ""; }

// Normalize a Firestore doc into the shape the UI uses.
function toMember(id, d) {
  d = d || {};
  return {
    id: id, email: str(d.email) || id, name: str(d.name), occ: str(d.occ), company: str(d.company), ind: str(d.ind),
    skills: arr(d.skills), help: arr(d.help), lookingForWork: d.lookingForWork === true, seekingNote: str(d.seekingNote),
    pref: str(d.pref) || "Either", phone: str(d.phone), contactEmail: str(d.contactEmail), note: str(d.note),
    status: d.status === "pending" ? "pending" : "active", uid: d.uid || null, preloaded: d.preloaded === true
  };
}

// ---------- gate (sign-in / status screens) ----------
var GATE_PANES = ["gate-loading", "gate-unconfigured", "gate-error", "gate-signin", "gate-sent", "gate-confirm", "gate-completing"];
function showGate(pane, msg, ok) {
  $("app").hidden = true;
  $("gate").hidden = false;
  GATE_PANES.forEach(function (p) { $(p).hidden = p !== pane; });
  var m = $("gate-msg");
  if (msg) { m.textContent = msg; m.hidden = false; m.className = "gatemsg " + (ok ? "ok" : "err"); } else { m.hidden = true; }
}
function isConfigured(c) {
  if (!c) return false;
  return ["apiKey", "authDomain", "projectId", "appId"].every(function (k) {
    var v = c[k];
    return typeof v === "string" && v.trim() !== "" && v.indexOf("PASTE_") < 0 && v.indexOf("YOUR_") < 0;
  });
}
function cleanUrl() {
  try {
    var u = new URL(location.href);
    ["apiKey", "oobCode", "mode", "lang", "continueUrl", "tenantId"].forEach(function (k) { u.searchParams.delete(k); });
    history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
  } catch (e) {}
}
function authErrorText(err) {
  var code = (err && err.code) || "";
  if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") return "That sign-in link has expired or was already used. Enter your email to get a new one.";
  if (code === "auth/invalid-email") return "That email doesn't match this sign-in link. Please enter the email the link was sent to.";
  if (code === "auth/too-many-requests") return "Too many attempts. Please wait a few minutes and try again.";
  if (code === "auth/network-request-failed") return "Network problem. Check your connection and try again.";
  if (code === "auth/popup-blocked") return "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "Google sign-in was closed before finishing.";
  if (code === "auth/unauthorized-domain" || code === "auth/unauthorized-continue-uri") return "This web address isn't authorized in Firebase yet (Authentication → Settings → Authorized domains).";
  if (code === "auth/operation-not-allowed") return "This sign-in method isn't turned on in Firebase yet.";
  if (code === "auth/user-disabled") return "This account has been disabled. Please contact a quorum leader.";
  if (code === "auth/invalid-api-key" || code === "auth/api-key-not-valid.-please-pass-a-valid-api-key.") return "The Firebase settings in firebase-config.js don't look right.";
  return "Something went wrong" + (code ? " (" + code + ")" : "") + ". Please try again.";
}

$("gate-reload").addEventListener("click", function () { location.reload(); });

// ---------- boot ----------
(async function boot() {
  showGate("gate-loading");
  if (!isConfigured(firebaseConfig)) { showGate("gate-unconfigured"); return; }

  var A, F, app, auth, db;
  try {
    A = await import(SDK + "firebase-auth.js");
    F = await import(SDK + "firebase-firestore.js");
    var App = await import(SDK + "firebase-app.js");
    app = App.initializeApp(firebaseConfig);
    auth = A.getAuth(app);
    db = F.getFirestore(app);
  } catch (err) {
    console.error("EQ directory: Firebase failed to load", err);
    showGate("gate-error", "Couldn't load the sign-in service. Check your connection and try again.");
    return;
  }

  // ---- state ----
  var user = null, myEmail = "", isAdmin = false;
  var members = [];          // active members (directory)
  var myDoc = null;          // my own member doc (any status) or null
  var allDocs = [];          // admin: every member doc
  var unsubs = [];
  var state = { q: "", ind: "All", help: "All" };
  var addedHelp = [], addedPref = "Either", flashId = null;
  var adminEditId = null;    // admin editing someone else's doc
  var currentView = "directory";

  // ================= AUTH FLOW =================
  var linkPending = false;
  try { linkPending = A.isSignInWithEmailLink(auth, location.href); } catch (e) { linkPending = false; }

  function actionSettings() {
    return { url: location.origin + location.pathname, handleCodeInApp: true };
  }

  async function sendLink(email) {
    await A.sendSignInLinkToEmail(auth, email, actionSettings());
    lsSet(EMAIL_KEY, email);
    $("sent-email").textContent = email;
    showGate("gate-sent");
  }

  async function finishLink(email) {
    showGate("gate-completing");
    try {
      await A.signInWithEmailLink(auth, email, location.href);
      lsDel(EMAIL_KEY);
      cleanUrl();
      linkPending = false;
      // onAuthStateChanged takes it from here
    } catch (err) {
      console.warn("EQ directory: email link sign-in failed", err);
      var code = err && err.code;
      if (code === "auth/invalid-email" || code === "auth/user-mismatch") {
        showGate("gate-confirm", authErrorText(err));
        $("confirm-email").value = email;
      } else {
        cleanUrl(); linkPending = false;
        showGate("gate-signin", authErrorText(err));
      }
    }
  }

  $("emailForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var email = normEmail($("signin-email").value);
    $("f-signin-email").classList.toggle("bad", !validEmail(email));
    if (!validEmail(email)) return;
    var btn = $("sendLinkBtn"); btn.disabled = true; btn.textContent = "Sending…";
    try { await sendLink(email); }
    catch (err) { console.warn(err); showGate("gate-signin", authErrorText(err)); }
    finally { btn.disabled = false; btn.textContent = "Email me a sign-in link"; }
  });
  $("sent-back").addEventListener("click", function () { showGate("gate-signin"); $("signin-email").focus(); });

  $("confirmForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = normEmail($("confirm-email").value);
    $("f-confirm-email").classList.toggle("bad", !validEmail(email));
    if (!validEmail(email)) return;
    finishLink(email);
  });

  $("googleBtn").addEventListener("click", async function () {
    var provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try { await A.signInWithPopup(auth, provider); }
    catch (err) {
      var code = err && err.code;
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try { await A.signInWithRedirect(auth, provider); } catch (e2) { showGate("gate-signin", authErrorText(e2)); }
        return;
      }
      showGate("gate-signin", authErrorText(err));
    }
  });

  try { await A.getRedirectResult(auth); } catch (err) { console.warn("redirect result", err); }

  if (linkPending) {
    var saved = normEmail(lsGet(EMAIL_KEY));
    if (saved) { finishLink(saved); }
    else { showGate("gate-confirm"); setTimeout(function () { $("confirm-email").focus(); }, 50); }
  }

  A.onAuthStateChanged(auth, function (u) {
    if (u) { onSignedIn(u); }
    else {
      user = null;
      stopListening();
      if (!linkPending) showGate("gate-signin");
    }
  });

  // ================= DATA =================
  function stopListening() {
    unsubs.forEach(function (f) { try { f(); } catch (e) {} });
    unsubs = [];
    members = []; myDoc = null; allDocs = []; isAdmin = false;
  }

  async function onSignedIn(u) {
    if (user && user.uid === u.uid) return;
    user = u;
    myEmail = normEmail(u.email);
    if (linkPending) { cleanUrl(); linkPending = false; lsDel(EMAIL_KEY); }
    if (!myEmail) {
      showGate("gate-error", "Your sign-in doesn't include an email address, so we can't match you to a profile. Please sign out and use the email link instead.");
      return;
    }
    stopListening();
    showGate("gate-loading");

    // Admin? The admins list can only be read by admins, so a permission error means "not an admin".
    isAdmin = false;
    try {
      var ad = await F.getDoc(F.doc(db, "config", "admins"));
      if (ad.exists()) {
        var list = arr(ad.data().emails).map(normEmail);
        isAdmin = list.indexOf(myEmail) > -1;
      } else {
        console.warn("EQ directory: config/admins doc is missing. See README step 7.");
      }
    } catch (e) { isAdmin = false; }

    // Make sure I have a claimed record (claims a preload, if there is one).
    try { await ensureMyRecord(); }
    catch (e) { console.warn("EQ directory: could not claim record", e); }

    startApp();
  }

  async function ensureMyRecord() {
    var ref = F.doc(db, "members", myEmail);
    await F.runTransaction(db, async function (tx) {
      var snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          email: myEmail, name: str(user.displayName).slice(0, 120), phone: "", status: "pending",
          uid: user.uid, preloaded: false, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp()
        });
      } else if (!snap.data().uid) {
        tx.update(ref, { uid: user.uid, updatedAt: F.serverTimestamp() });
      }
    });
  }

  function startApp() {
    $("gate").hidden = true;
    $("app").hidden = false;
    $("footEmail").textContent = myEmail;
    $("acctBtn").textContent = isAdmin ? "Admin · Account" : "Account";
    $("tab-admin").hidden = !isAdmin;
    renderFilters();
    refresh();

    // Directory: active members only
    unsubs.push(F.onSnapshot(F.query(F.collection(db, "members"), F.where("status", "==", "active")), function (qs) {
      members = [];
      qs.forEach(function (d) { members.push(toMember(d.id, d.data())); });
      members.sort(function (a, b) { return a.name.localeCompare(b.name); });
      refresh();
    }, function (err) { console.error("directory listen failed", err); $("resultline").textContent = "Couldn't load the directory. " + (err.code === "permission-denied" ? "Access was denied by the database rules." : "Check your connection."); }));

    // My own record
    unsubs.push(F.onSnapshot(F.doc(db, "members", myEmail), function (snap) {
      myDoc = snap.exists() ? toMember(snap.id, snap.data()) : null;
      onMyDocChanged();
    }, function (err) { console.error("my record listen failed", err); }));

    if (isAdmin) {
      unsubs.push(F.onSnapshot(F.collection(db, "members"), function (qs) {
        allDocs = [];
        qs.forEach(function (d) { allDocs.push(toMember(d.id, d.data())); });
        allDocs.sort(function (a, b) { return (a.name || a.email).localeCompare(b.name || b.email); });
        renderAdminList();
      }, function (err) { console.error("admin listen failed", err); }));
      setupShare();
    }
  }

  function myActive() { return myDoc && myDoc.status === "active"; }

  var onboardChecked = false;
  function onMyDocChanged() {
    updateAddTab();
    refresh();
    if (!onboardChecked && myDoc !== null) {
      onboardChecked = true;
      if (!myActive() && lsGet("eqdir_ob_" + user.uid) !== "1") showOnboarding();
    } else if (!onboardChecked && myDoc === null && user) {
      // record was removed (e.g., by an admin) — recreate a pending one
      ensureMyRecord().catch(function (e) { console.warn(e); });
    }
    if (currentView === "add" && !adminEditId && !formDirty) fillForm(myDoc);
  }

  function updateAddTab() {
    var active = myActive();
    $("tab-add-label").textContent = active ? "My Profile" : "Add Yourself";
    $("setupBanner").hidden = !!active;
    if (!active) {
      var pre = myDoc && myDoc.preloaded;
      $("setupBannerText").textContent = pre ? "Welcome" + (myDoc.name ? ", " + myDoc.name.split(" ")[0] : "") + "! Your spot is saved. Finish your profile to appear in the directory." : "You're not in the directory yet.";
      $("setupBannerBtn").textContent = pre ? "Finish your profile" : "Add Yourself";
    }
  }

  // ================= DIRECTORY UI (same behavior as the demo) =================
  function all() { return members; }
  function findMember(id) {
    var m = members.filter(function (x) { return x.id === id; })[0];
    if (!m && isAdmin) m = allDocs.filter(function (x) { return x.id === id; })[0];
    return m;
  }

  function renderSummary() {
    var a = all(), work = 0, hire = 0, ref = 0;
    a.forEach(function (m) { if (m.lookingForWork) work++; if (m.help.indexOf("Hiring Manager") > -1) hire++; if (m.help.indexOf("Referrals") > -1) ref++; });
    var noOther = !state.q && state.ind === "All";
    function stat(f, cls, n, label) { var on = f === "All" ? (state.help === "All" && noOther) : (state.help === f); return '<button type="button" class="stat' + cls + '" data-f="' + esc(f) + '" aria-pressed="' + on + '" aria-label="' + n + ' ' + esc(label) + (f === "All" ? ", show everyone" : ", show only these members") + '"><b>' + n + '</b><span>' + esc(label) + '</span></button>'; }
    $("summary").innerHTML =
      stat("All", "", a.length, "Total Members") +
      stat(WORK, " work", work, "Looking for Work") +
      stat("Hiring Manager", " teal", hire, "Hiring Now") +
      stat("Referrals", " teal", ref, "Open to Referrals");
  }
  function syncChips() { var c = $("chips").querySelectorAll(".chip"); for (var i = 0; i < c.length; i++) c[i].setAttribute("aria-pressed", String(c[i].getAttribute("data-h") === state.help)); }
  function scrollToResults() {
    var r = $("resultline"); if (!r || !r.getBoundingClientRect) return;
    var bar = document.querySelector(".appbar"), off = (bar ? bar.offsetHeight : 0) + 8;
    var top = r.getBoundingClientRect().top;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (top > off && top < vh * 0.55) return;
    var y = top + (window.pageYOffset || document.documentElement.scrollTop || 0) - off;
    try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (x) { window.scrollTo(0, y); }
  }
  function renderFilters() {
    var opts = '<option value="All">All industries</option>' + INDUSTRIES.map(function (i) { return '<option>' + esc(i) + '</option>'; }).join("");
    $("industry").innerHTML = opts;
    $("ind").innerHTML = '<option value="">Select industry…</option>' + INDUSTRIES.map(function (i) { return '<option>' + esc(i) + '</option>'; }).join("");
    $("chips").innerHTML = ["All", WORK].concat(HELP).map(function (h) { return '<button type="button" class="chip' + (h === WORK ? " work" : "") + '" data-h="' + esc(h) + '" aria-pressed="' + (h === state.help) + '">' + esc(h) + '</button>'; }).join("");
    $("helpPills").innerHTML = HELP.map(function (h) { return '<button type="button" class="chip" data-h="' + esc(h) + '" aria-pressed="false">' + esc(h) + '</button>'; }).join("");
    $("contactPills").innerHTML = ["Text", "Email", "Either"].map(function (h) { return '<button type="button" class="chip" data-c="' + h + '" aria-pressed="' + (h === addedPref) + '">' + h + '</button>'; }).join("");
  }
  function matches(m) {
    if (state.ind !== "All" && m.ind !== state.ind) return false;
    if (state.help === WORK) { if (!m.lookingForWork) return false; }
    else if (state.help !== "All" && m.help.indexOf(state.help) < 0) return false;
    if (state.q) {
      var hay = [m.name, m.occ, m.company, m.ind, m.skills.join(" "), m.help.join(" "), m.note, m.lookingForWork ? "looking for work " + (m.seekingNote || "") : ""].join(" ").toLowerCase();
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
    }
    return true;
  }
  function renderGrid() {
    var list = all().filter(matches);
    $("resultline").textContent = list.length + (list.length === 1 ? " brother" : " brothers") + " shown";
    if (!list.length) {
      $("grid").innerHTML = '<div class="empty" style="grid-column:1/-1">' + (all().length ? '<b>No matches</b><br>Try a different search or clear the filters.' : '<b>No members yet</b><br>Be the first to add yourself!') + '</div>';
      return;
    }
    $("grid").innerHTML = list.map(function (m) {
      var badges = "";
      if (m.lookingForWork) badges += '<span class="tag work">Looking for work</span>';
      if (m.help.indexOf("Hiring Manager") > -1) badges += '<span class="tag hot">Hiring</span>';
      if (m.help.indexOf("Referrals") > -1) badges += '<span class="tag hot">Open to Referrals</span>';
      return '<div class="card' + (m.id === flashId ? " flash" : "") + '" tabindex="0" role="button" data-id="' + esc(m.id) + '" aria-label="View ' + esc(m.name) + '">' +
        '<div class="who"><div class="avatar" style="background:' + color(m.name) + '">' + esc(initials(m.name)) + '</div><div><h3>' + esc(m.name) + (m.id === myEmail ? '<span class="you">You</span>' : '') + '</h3><p>' + esc(m.occ) + (m.company ? ' · ' + esc(m.company) : '') + '</p></div></div>' +
        '<div><span class="tag ind">' + esc(m.ind) + '</span>' + badges + '</div>' +
        (m.skills.length ? '<div><div class="label">Skills</div>' + m.skills.slice(0, 4).map(function (s) { return '<span class="tag skill">' + esc(s) + '</span>'; }).join("") + '</div>' : '') +
        (m.help.length ? '<div><div class="label">How I can help</div>' + m.help.map(function (s) { return '<span class="tag help">' + esc(s) + '</span>'; }).join("") + '</div>' : '') +
        '<div class="more">View &amp; Contact <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></div></div>';
    }).join("");
    if (flashId) { var el = document.querySelector('[data-id="' + CSS.escape(flashId) + '"]'); if (el && el.scrollIntoView) try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (x) { el.scrollIntoView(); } flashId = null; }
  }
  function refresh() { renderSummary(); renderGrid(); $("clearq").classList.toggle("show", !!state.q); }

  var VIEWS = ["directory", "add", "info", "admin"];
  function showView(v) {
    if (v === "admin" && !isAdmin) v = "directory";
    if (v === "add" && currentView !== "add") { adminEditId = null; formDirty = false; fillForm(myDoc); updateFormMode(); }
    currentView = v;
    VIEWS.forEach(function (n) {
      $("view-" + n).classList.toggle("active", n === v);
      $("tab-" + n).setAttribute("aria-selected", String(n === v));
    });
    window.scrollTo(0, 0);
  }

  // ---------- member modal ----------
  var lastFocus = null;
  function openModal(id) {
    var m = findMember(id); if (!m) return;
    lastFocus = document.activeElement;
    var phone = m.phone && /\d/.test(m.phone) ? m.phone : "";
    var email = m.contactEmail || m.email || "";
    var mine = m.id === myEmail;
    var canEdit = mine || isAdmin;
    $("modal").innerHTML =
      '<div class="mhead"><div class="avatar" style="background:' + color(m.name) + '">' + esc(initials(m.name)) + '</div><div><h2 id="mname">' + esc(m.name || m.email) + '</h2><p>' + esc(m.occ) + (m.company ? ' · ' + esc(m.company) : '') + '</p></div><button class="xbtn" id="xclose" aria-label="Close">×</button></div>' +
      '<div class="mbody">' +
      '<div><span class="tag ind">' + esc(m.ind) + '</span>' + (m.lookingForWork ? '<span class="tag work">Looking for work</span>' : '') + (m.status === "pending" ? '<span class="tag pending">Pending · not in directory yet</span>' : '') + '</div>' +
      (m.lookingForWork ? '<div><div class="label">Looking for work</div><div class="seeking">' + (m.seekingNote ? esc(m.seekingNote) : 'Open to job leads and referrals.') + '<span class="refhint">Know an opening? Reach out to share a referral.</span></div></div>' : '') +
      (m.skills.length ? '<div><div class="label">Skills &amp; trades</div>' + m.skills.map(function (s) { return '<span class="tag skill">' + esc(s) + '</span>'; }).join("") + '</div>' : '') +
      (m.help.length ? '<div><div class="label">How I can help</div>' + m.help.map(function (s) { return '<span class="tag help">' + esc(s) + '</span>'; }).join("") + '</div>' : '') +
      (m.note ? '<div><div class="label">About / note</div><div class="note">' + esc(m.note) + '</div></div>' : '') +
      '<div class="contactbox"><div><span>Preferred contact</span><b>' + esc(m.pref || "Either") + '</b></div>' + (phone ? '<div><span>Phone</span><b>' + esc(phone) + '</b></div>' : '') + (email ? '<div><span>Email</span><b>' + esc(email) + '</b></div>' : '') + (!phone && !email ? '<div><span>Contact</span><b>Ask a quorum leader</b></div>' : '') + '</div>' +
      '<div class="actions">' + (phone ? '<a class="btn primary" href="sms:' + esc(phone.replace(/[^\d+]/g, "")) + '">Text</a>' : '') + (email ? '<a class="btn navy" href="mailto:' + esc(email) + '">Email</a>' : '') + '<button class="btn ghost" data-act="copy" data-id="' + esc(m.id) + '">Copy Contact</button></div>' +
      (canEdit ? '<div class="actions">' + (m.status !== "pending" || mine ? '<button class="btn ghost" data-act="edit" data-id="' + esc(m.id) + '">' + (mine ? 'Edit my profile' : 'Edit (admin)') + '</button>' : '<button class="btn ghost" data-act="edit" data-id="' + esc(m.id) + '">Edit (admin)</button>') + (!mine || isAdmin ? (isAdmin ? '<button class="btn danger" data-act="delete" data-id="' + esc(m.id) + '">Remove (admin)</button>' : '') : '') + '</div>' : '') +
      '</div>';
    $("overlay").classList.add("open"); $("overlay").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("xclose").focus();
  }
  function closeModal() {
    $("overlay").classList.remove("open"); $("overlay").setAttribute("aria-hidden", "true");
    if (!$("obOverlay").classList.contains("open")) document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function copyText(t, msg) {
    var done = function () { toast(msg); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, function () { fallback(); }); return; }
    } catch (e) {}
    fallback();
    function fallback() {
      try { var ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); } catch (e) {}
      done();
    }
  }

  // ---------- add / edit form ----------
  var formDirty = false;
  function resetWork() { $("seekWrap").classList.remove("show"); $("seeking").disabled = true; }
  function setHelpPills() { var c = $("helpPills").querySelectorAll(".chip"); for (var i = 0; i < c.length; i++) c[i].setAttribute("aria-pressed", String(addedHelp.indexOf(c[i].getAttribute("data-h")) > -1)); }
  function setPrefPills() { var c = $("contactPills").querySelectorAll(".chip"); for (var i = 0; i < c.length; i++) c[i].setAttribute("aria-pressed", String(c[i].getAttribute("data-c") === addedPref)); }
  function fillForm(m) {
    m = m || {};
    $("name").value = str(m.name); $("occ").value = str(m.occ); $("company").value = str(m.company);
    $("ind").value = INDUSTRIES.indexOf(m.ind) > -1 ? m.ind : "";
    $("skills").value = arr(m.skills).join(", ");
    addedHelp = arr(m.help).filter(function (h) { return HELP.indexOf(h) > -1; });
    addedPref = ["Text", "Email", "Either"].indexOf(m.pref) > -1 ? m.pref : "Either";
    setHelpPills(); setPrefPills();
    $("lfw").checked = m.lookingForWork === true;
    $("seeking").value = str(m.seekingNote);
    $("seekWrap").classList.toggle("show", $("lfw").checked); $("seeking").disabled = !$("lfw").checked;
    $("contact").value = str(m.phone) || str(m.contactEmail);
    $("note").value = str(m.note);
    ["f-name", "f-occ", "f-ind"].forEach(function (id) { $(id).classList.remove("bad"); });
  }
  function updateFormMode() {
    var target = adminEditId ? allDocs.filter(function (x) { return x.id === adminEditId; })[0] : myDoc;
    var editingOther = !!adminEditId;
    $("adminEditBar").hidden = !editingOther;
    if (editingOther) $("adminEditText").textContent = "Editing " + ((target && (target.name || target.email)) || "member") + "'s profile (admin).";
    var active = target && target.status === "active";
    if (editingOther) {
      $("formTitle").textContent = "Edit Member";
      $("formSub").textContent = "Changes are saved to this member's listing.";
      $("saveBtn").textContent = "Save Changes";
    } else if (active) {
      $("formTitle").textContent = "My Profile";
      $("formSub").textContent = "Update your info anytime. Everything except the starred fields is optional.";
      $("saveBtn").textContent = "Save Changes";
    } else if (target && target.preloaded) {
      $("formTitle").textContent = "Finish Your Profile";
      $("formSub").textContent = "We saved your spot. Check your name, fill in the starred fields, and save to appear in the directory.";
      $("saveBtn").textContent = "Save & Join Directory";
    } else {
      $("formTitle").textContent = "Add Yourself";
      $("formSub").textContent = "Takes about 60 seconds. Share only what you're comfortable with — everything except the starred fields is optional.";
      $("saveBtn").textContent = "Add to Directory";
    }
    var note = $("formNote");
    note.hidden = true;
    if (editingOther && target && target.status === "pending") { note.hidden = false; note.textContent = "This brother hasn't finished his profile yet. Saving here will add him to the directory."; }
    $("removeMeBtn").hidden = !(!editingOther && active);
    $("resetForm").hidden = !!active && !editingOther ? false : false;
  }

  function limit(s, n) { return String(s || "").slice(0, n); }

  async function saveProfile(e) {
    e.preventDefault();
    var name = $("name").value.trim(), occ = $("occ").value.trim(), ind = $("ind").value;
    $("f-name").classList.toggle("bad", !name); $("f-occ").classList.toggle("bad", !occ); $("f-ind").classList.toggle("bad", !ind);
    if (!name || !occ || !ind) { toast("Please fill in the required fields"); var bad = document.querySelector(".field.bad input,.field.bad select"); if (bad) bad.focus(); return; }
    var c = $("contact").value.trim(), phone = "", contactEmail = "";
    if (c.indexOf("@") > -1) contactEmail = c; else phone = c;
    var targetId = adminEditId || myEmail;
    var existing = adminEditId ? allDocs.filter(function (x) { return x.id === adminEditId; })[0] : myDoc;
    var data = {
      email: targetId,
      name: limit(name, 120), occ: limit(occ, 120), company: limit($("company").value.trim(), 120), ind: ind,
      skills: $("skills").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 30).map(function (s) { return limit(s, 60); }),
      help: addedHelp.slice(), lookingForWork: $("lfw").checked, seekingNote: $("lfw").checked ? limit($("seeking").value.trim(), 140) : "",
      pref: addedPref, phone: limit(phone, 40), contactEmail: limit(contactEmail, 254), note: limit($("note").value.trim(), 1000),
      status: "active",
      preloaded: existing ? !!existing.preloaded : false,
      uid: existing && existing.uid ? existing.uid : (adminEditId ? null : user.uid),
      updatedAt: F.serverTimestamp()
    };
    if (!adminEditId) data.uid = user.uid; // owner always writes their own uid
    var btn = $("saveBtn"); btn.disabled = true;
    try {
      var ref = F.doc(db, "members", targetId);
      if (existing) {
        await F.updateDoc(ref, data);
      } else {
        data.createdAt = F.serverTimestamp();
        await F.setDoc(ref, data);
      }
      var wasActive = existing && existing.status === "active";
      var editedOther = !!adminEditId;
      adminEditId = null; formDirty = false;
      state = { q: "", ind: "All", help: "All" }; $("q").value = ""; $("industry").value = "All";
      if (!editedOther) flashId = targetId;
      refresh(); showView("directory");
      toast(editedOther ? "Saved changes." : (wasActive ? "Saved! Your profile is updated." : "Added! You're now in the directory."));
    } catch (err) {
      console.error("save failed", err);
      toast(err && err.code === "permission-denied" ? "You don't have permission to save this profile." : "Couldn't save. Check your connection and try again.");
    } finally { btn.disabled = false; }
  }

  async function removeDoc(id, label) {
    try { await F.deleteDoc(F.doc(db, "members", id)); toast("Removed " + label + "."); return true; }
    catch (err) { console.error(err); toast(err && err.code === "permission-denied" ? "You don't have permission to remove this." : "Couldn't remove. Try again."); return false; }
  }

  // ---------- onboarding ----------
  function showOnboarding() {
    var pre = myDoc && myDoc.preloaded;
    var first = myDoc && myDoc.name ? myDoc.name.replace(/^(Brother|Bro\.?|Elder)\s+/i, "").split(" ")[0] : "";
    $("obModal").innerHTML =
      '<div class="mhead" style="justify-content:center"><h2 id="obTitle">' + (pre ? "Welcome" + (first ? ", " + esc(first) : "") + "!" : "Welcome to the EQ Directory!") + '</h2><button class="xbtn" id="obClose" aria-label="Close">×</button></div>' +
      '<div class="mbody ob">' +
      '<div class="obicon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F766E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.4"/><path d="M17 14.2c2.4.2 4.2 2.2 4.2 4.8"/></svg></div>' +
      '<p>' + (pre ? "Your spot in the quorum directory is already saved. Here's how it works:" : "This is where brothers in the quorum share their skills and help each other find work. Here's how it works:") + '</p>' +
      '<ol>' +
      '<li><span class="stepnum">1</span><span><b>Find brothers</b> by skill, industry, or how they can help, like referrals, mentoring, or hiring.</span></li>' +
      '<li><span class="stepnum work">2</span><span><b>Help brothers looking for work.</b> Tap <b>Looking for Work</b> at the top to see who could use a lead.</span></li>' +
      '<li><span class="stepnum">3</span><span><b>' + (pre ? "Finish your profile" : "Add yourself") + '</b> so others know what you do and how you can help. It takes about a minute, and it\'s opt-in.</span></li>' +
      '</ol>' +
      '<div class="actions"><button type="button" class="btn primary" id="obGo">' + (pre ? "Finish your profile" : "Add Yourself") + '</button><button type="button" class="btn ghost" id="obLater">Look around first</button></div>' +
      '</div>';
    $("obOverlay").classList.add("open"); $("obOverlay").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    lsSet("eqdir_ob_" + user.uid, "1");
    $("obGo").focus();
  }
  function closeOnboarding() {
    $("obOverlay").classList.remove("open"); $("obOverlay").setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  // ---------- account ----------
  function openAccount() {
    lastFocus = document.activeElement;
    $("modal").innerHTML =
      '<div class="mhead"><div class="avatar" style="background:' + color(myDoc && myDoc.name || myEmail) + '">' + esc(initials(myDoc && myDoc.name || myEmail)) + '</div><div><h2 id="mname">Your Account</h2><p>' + esc(myEmail) + (isAdmin ? ' · Admin' : '') + '</p></div><button class="xbtn" id="xclose" aria-label="Close">×</button></div>' +
      '<div class="mbody"><div class="actions">' +
      '<button class="btn primary" data-acct="profile">' + (myActive() ? "Edit my profile" : (myDoc && myDoc.preloaded ? "Finish your profile" : "Add Yourself")) + '</button>' +
      '<button class="btn ghost" data-acct="howto">Add to Home Screen</button>' +
      (isAdmin ? '<button class="btn ghost" data-acct="admin">Admin &amp; Share</button>' : '') +
      '<button class="btn danger" data-acct="signout">Sign out</button>' +
      '</div></div>';
    $("overlay").classList.add("open"); $("overlay").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  async function signOut() {
    try { await A.signOut(auth); } catch (e) { console.warn(e); }
    onboardChecked = false;
    closeModal();
    toast("Signed out.");
  }

  // ---------- admin: preload ----------
  function parseList(text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    var delim = text.indexOf("\t") > -1 ? "\t" : ",";
    // CSV tokenizer (handles quotes and newlines inside quotes)
    var rows = [], row = [], cur = "", inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += ch;
    }
    row.push(cur); rows.push(row);
    rows = rows.map(function (r) { return r.map(function (c) { return c.trim(); }); }).filter(function (r) { return r.some(Boolean); });
    if (!rows.length) return [];
    // Header detection + column mapping
    var map = { name: 0, email: 1, phone: 2, first: -1, last: -1 };
    var h = rows[0].map(function (c) { return c.toLowerCase(); });
    var hasHeader = h.some(function (c) { return /e-?mail/.test(c); }) && !rows[0].some(function (c) { return c.indexOf("@") > -1; });
    if (hasHeader) {
      map = { name: -1, email: -1, phone: -1, first: -1, last: -1 };
      h.forEach(function (c, idx) {
        if (map.email < 0 && /e-?mail/.test(c)) map.email = idx;
        else if (map.phone < 0 && /(phone|mobile|cell|tel)/.test(c)) map.phone = idx;
        else if (map.first < 0 && /first/.test(c)) map.first = idx;
        else if (map.last < 0 && /last|surname/.test(c)) map.last = idx;
        else if (map.name < 0 && /name/.test(c)) map.name = idx;
      });
      rows = rows.slice(1);
    }
    var out = [];
    rows.forEach(function (r) {
      // If no header and the email isn't in column 2, find it.
      var emailIdx = map.email;
      if (!hasHeader && !(r[1] && r[1].indexOf("@") > -1)) { var k = r.findIndex(function (c) { return c.indexOf("@") > -1; }); if (k > -1) emailIdx = k; }
      var email = normEmail(emailIdx > -1 ? r[emailIdx] : "");
      var name = "";
      if (map.first > -1 || map.last > -1) name = [map.first > -1 ? r[map.first] : "", map.last > -1 ? r[map.last] : ""].filter(Boolean).join(" ");
      if (!name && map.name > -1 && map.name !== emailIdx) name = r[map.name] || "";
      if (!name && !hasHeader) name = r.filter(function (c, idx) { return idx !== emailIdx && !/^[\d\s()+.\-]+$/.test(c); })[0] || "";
      if (name.indexOf(",") > -1 && map.first < 0) { var parts = name.split(","); if (parts.length === 2) name = (parts[1].trim() + " " + parts[0].trim()).trim(); } // "Smith, John"
      var phone = map.phone > -1 && map.phone !== emailIdx ? (r[map.phone] || "") : "";
      if (!phone && !hasHeader) phone = r.filter(function (c, idx) { return idx !== emailIdx && /^[\d\s()+.\-]{7,}$/.test(c); })[0] || "";
      out.push({ name: name.slice(0, 120), email: email, phone: phone.slice(0, 40) });
    });
    return out;
  }

  var preloadRows = [];
  function checkPreload() {
    var rows = parseList($("preloadText").value);
    var seen = {};
    var existing = {};
    allDocs.forEach(function (d) { existing[d.id] = d; });
    preloadRows = rows.map(function (r) {
      var status = "ok", why = "";
      if (!r.email || !validEmail(r.email)) { status = "skip"; why = "missing or invalid email"; }
      else if (r.email.indexOf("/") > -1) { status = "skip"; why = "invalid email"; }
      else if (seen[r.email]) { status = "skip"; why = "duplicate in list"; }
      else if (existing[r.email]) { status = "skip"; why = existing[r.email].status === "pending" ? "already preloaded / signed in" : "already in directory"; }
      if (r.email) seen[r.email] = true;
      return { name: r.name, email: r.email, phone: r.phone, status: status, why: why };
    });
    var ok = preloadRows.filter(function (r) { return r.status === "ok"; }).length;
    var p = $("preloadPreview");
    if (!preloadRows.length) { p.innerHTML = '<div class="hint">Nothing to check yet. Paste a list first.</div>'; $("preloadSave").disabled = true; return; }
    p.innerHTML = '<div style="margin-bottom:6px"><b>' + ok + '</b> ready to add' + (preloadRows.length - ok ? ', <b>' + (preloadRows.length - ok) + '</b> skipped' : '') + '</div>' +
      '<table><tr><th>Name</th><th>Email</th><th>Phone</th><th></th></tr>' +
      preloadRows.map(function (r) { return '<tr class="' + (r.status === "skip" ? "skip" : "") + '"><td>' + esc(r.name || "—") + '</td><td>' + esc(r.email || "—") + '</td><td>' + esc(r.phone || "") + '</td><td>' + esc(r.status === "ok" ? "Ready" : "Skip: " + r.why) + '</td></tr>'; }).join("") + '</table>';
    $("preloadSave").disabled = ok === 0;
    $("preloadSave").textContent = ok ? "Add " + ok + " to Preloaded List" : "Add to Preloaded List";
  }

  async function savePreload() {
    var rows = preloadRows.filter(function (r) { return r.status === "ok"; });
    if (!rows.length) return;
    var btn = $("preloadSave"); btn.disabled = true;
    var added = 0, failed = 0;
    try {
      for (var i = 0; i < rows.length; i += 400) {
        var chunk = rows.slice(i, i + 400);
        var batch = F.writeBatch(db);
        chunk.forEach(function (r) {
          batch.set(F.doc(db, "members", r.email), {
            email: r.email, name: r.name || "", phone: r.phone || "", status: "pending", uid: null, preloaded: true,
            createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp()
          });
        });
        try { await batch.commit(); added += chunk.length; } catch (err) { console.error("preload failed", err); failed += chunk.length; }
      }
      if (added) { toast("Preloaded " + added + (added === 1 ? " brother." : " brothers.") + (failed ? " " + failed + " failed." : "")); $("preloadText").value = ""; }
      else toast("Couldn't save the list. Check your connection and admin access.");
      checkPreload();
    } finally { btn.disabled = false; }
  }

  function renderAdminList() {
    if (!isAdmin) return;
    var q = ($("adminQ").value || "").trim().toLowerCase();
    var list = allDocs.filter(function (m) { return !q || (m.name + " " + m.email + " " + m.phone).toLowerCase().indexOf(q) > -1; });
    var pend = allDocs.filter(function (m) { return m.status === "pending"; }).length;
    $("adminCount").textContent = (allDocs.length - pend) + " in directory · " + pend + " pending";
    if (!list.length) { $("adminList").innerHTML = '<div class="empty">' + (allDocs.length ? "No matches." : "No members yet. Preload a list above or share the link.") + '</div>'; return; }
    $("adminList").innerHTML = list.map(function (m) {
      var label = m.name || "(no name yet)";
      var sub = m.email + (m.phone ? " · " + m.phone : "") + (m.status === "pending" ? (m.uid ? " · signed in, profile not finished" : (m.preloaded ? " · preloaded" : "")) : "");
      return '<div class="adminrow"><div class="avatar" style="background:' + color(m.name || m.email) + '">' + esc(initials(m.name || m.email)) + '</div>' +
        '<div class="grow"><b>' + esc(label) + (m.status === "pending" ? ' <span class="tag pending" style="margin:0">Pending</span>' : '') + '</b><span>' + esc(sub) + '</span></div>' +
        '<button type="button" class="btn ghost" data-admin="edit" data-id="' + esc(m.id) + '">Edit</button>' +
        '<button type="button" class="btn danger" data-admin="delete" data-id="' + esc(m.id) + '">Remove</button></div>';
    }).join("");
  }

  function startAdminEdit(id) {
    var m = allDocs.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    adminEditId = id === myEmail ? null : id;
    formDirty = false;
    showView("add");
    fillForm(m);
    updateFormMode();
  }

  // ---------- admin: share + QR ----------
  function shareUrl() {
    if (APP_SHARE_URL) return APP_SHARE_URL;
    return location.origin + location.pathname;
  }
  var shareReady = false;
  async function setupShare() {
    if (shareReady) return; shareReady = true;
    var url = shareUrl();
    $("shareUrl").value = url;
    $("nativeShare").hidden = !(navigator.share);
    try {
      if (!window.qrcode) await new Promise(function (res, rej) { var s = document.createElement("script"); s.src = QR_LIB; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      var qr = window.qrcode(0, "M");
      qr.addData(url); qr.make();
      $("qrBox").innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
      var svg = $("qrBox").querySelector("svg"); if (svg) { svg.style.width = "200px"; svg.style.height = "200px"; svg.style.display = "block"; svg.style.margin = "0 auto 8px"; svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "QR code for " + url); }
    } catch (e) {
      console.warn("QR library failed to load", e);
      $("qrBox").innerHTML = '<p class="hint">QR code couldn\'t load. Share the link instead.</p>';
    }
  }

  // ================= EVENTS =================
  function bind() {
    var tabs = document.querySelectorAll(".tab");
    for (var i = 0; i < tabs.length; i++) tabs[i].addEventListener("click", function () { showView(this.getAttribute("data-view")); });
    $("q").addEventListener("input", function () { state.q = this.value.trim(); refresh(); });
    $("clearq").addEventListener("click", function () { $("q").value = ""; state.q = ""; refresh(); $("q").focus(); });
    $("industry").addEventListener("change", function () { state.ind = this.value; refresh(); });
    $("chips").addEventListener("click", function (e) { var b = closestEl(e.target, ".chip"); if (!b) return; state.help = b.getAttribute("data-h"); var c = this.querySelectorAll(".chip"); for (var i = 0; i < c.length; i++) c[i].setAttribute("aria-pressed", String(c[i] === b)); refresh(); });
    $("summary").addEventListener("click", function (e) {
      var b = closestEl(e.target, ".stat"); if (!b) return;
      var f = b.getAttribute("data-f");
      state.help = (f === "All" || state.help === f) ? "All" : f;
      state.q = ""; state.ind = "All"; $("q").value = ""; $("industry").value = "All";
      syncChips(); refresh(); scrollToResults();
    });
    $("lfw").addEventListener("change", function () { $("seekWrap").classList.toggle("show", this.checked); $("seeking").disabled = !this.checked; if (this.checked) $("seeking").focus(); });
    $("form").addEventListener("input", function () { formDirty = true; });
    $("grid").addEventListener("click", function (e) { var c = closestEl(e.target, ".card"); if (c) openModal(c.getAttribute("data-id")); });
    $("grid").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { var c = closestEl(e.target, ".card"); if (c) { e.preventDefault(); openModal(c.getAttribute("data-id")); } } });
    $("overlay").addEventListener("click", function (e) { if (e.target === this || e.target.id === "xclose") closeModal(); });
    $("obOverlay").addEventListener("click", function (e) { if (e.target === this || e.target.id === "obClose" || e.target.id === "obLater") closeOnboarding(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if ($("overlay").classList.contains("open")) closeModal(); if ($("obOverlay").classList.contains("open")) closeOnboarding(); } });
    $("obModal").addEventListener("click", function (e) { if (e.target.id === "obGo") { closeOnboarding(); showView("add"); setTimeout(function () { ($("name").value ? $("occ") : $("name")).focus(); }, 50); } });
    $("setupBannerBtn").addEventListener("click", function () { showView("add"); });

    $("modal").addEventListener("click", async function (e) {
      var a = closestEl(e.target, "[data-acct]");
      if (a) {
        var k = a.getAttribute("data-acct");
        if (k === "signout") return signOut();
        closeModal();
        if (k === "profile") showView("add");
        if (k === "howto") showView("info");
        if (k === "admin") showView("admin");
        return;
      }
      var b = closestEl(e.target, "[data-act]"); if (!b) return;
      var id = b.getAttribute("data-id");
      var m = findMember(id); if (!m) return;
      var act = b.getAttribute("data-act"), first = (m.name || "them").replace(/^(Brother|Bro\.?|Elder)\s+/i, "").split(" ")[0];
      if (act === "copy") copyText([m.name, m.occ + (m.company ? ", " + m.company : ""), m.phone, m.contactEmail || m.email].filter(Boolean).join("\n"), "Contact copied for " + first);
      else if (act === "edit") { closeModal(); if (id === myEmail) { adminEditId = null; showView("add"); } else startAdminEdit(id); }
      else if (act === "delete") {
        if (!confirm("Remove " + (m.name || m.email) + " from the directory? This can't be undone.")) return;
        if (await removeDoc(id, m.name || m.email)) closeModal();
      }
    });
    $("helpPills").addEventListener("click", function (e) { var b = closestEl(e.target, ".chip"); if (!b) return; formDirty = true; var h = b.getAttribute("data-h"), i = addedHelp.indexOf(h); if (i > -1) addedHelp.splice(i, 1); else addedHelp.push(h); b.setAttribute("aria-pressed", String(i < 0)); });
    $("contactPills").addEventListener("click", function (e) { var b = closestEl(e.target, ".chip"); if (!b) return; formDirty = true; addedPref = b.getAttribute("data-c"); setPrefPills(); });
    $("resetForm").addEventListener("click", function () { formDirty = true; addedHelp = []; addedPref = "Either"; setTimeout(function () { setHelpPills(); setPrefPills(); resetWork(); ["f-name", "f-occ", "f-ind"].forEach(function (id) { $(id).classList.remove("bad"); }); }, 0); });
    $("form").addEventListener("submit", saveProfile);
    $("removeMeBtn").addEventListener("click", async function () {
      if (!confirm("Remove your listing from the directory? You can add yourself again later.")) return;
      if (await removeDoc(myEmail, "your listing")) { formDirty = false; showView("directory"); }
    });
    $("adminEditCancel").addEventListener("click", function () { adminEditId = null; formDirty = false; showView("admin"); });

    $("acctBtn").addEventListener("click", openAccount);
    $("signOutLink").addEventListener("click", signOut);
    $("signOutLink").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); signOut(); } });

    // admin
    $("preloadCheck").addEventListener("click", checkPreload);
    $("preloadText").addEventListener("input", function () { $("preloadSave").disabled = true; });
    $("preloadSave").addEventListener("click", savePreload);
    $("preloadFile").addEventListener("change", function () {
      var f = this.files && this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () { $("preloadText").value = String(r.result || ""); checkPreload(); };
      r.onerror = function () { toast("Couldn't read that file."); };
      r.readAsText(f);
      this.value = "";
    });
    $("adminQ").addEventListener("input", renderAdminList);
    $("adminList").addEventListener("click", async function (e) {
      var b = closestEl(e.target, "[data-admin]"); if (!b) return;
      var id = b.getAttribute("data-id"), m = allDocs.filter(function (x) { return x.id === id; })[0]; if (!m) return;
      if (b.getAttribute("data-admin") === "edit") startAdminEdit(id);
      else if (confirm("Remove " + (m.name || m.email) + "? This can't be undone.")) await removeDoc(id, m.name || m.email);
    });
    $("copyShare").addEventListener("click", function () { copyText($("shareUrl").value, "Link copied."); });
    $("nativeShare").addEventListener("click", function () { try { navigator.share({ title: "EQ Skills & Networking", url: $("shareUrl").value }); } catch (e) {} });
  }
  bind();
})();
