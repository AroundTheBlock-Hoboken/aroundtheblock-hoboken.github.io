// Around the Block - student accounts (sign in with a Stevens email code, saved resume, one-click apply)
(function () {
  "use strict";
  const cfg = window.ATB_CONFIG || {}, KEY = "atb-account";
  const YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Graduate student"];
  const INTERESTS = ["Coffee shop", "Restaurant", "Retail", "Fitness", "Childcare"];
  let session = null, profile = null, after = null;
  try { session = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const keep = s => { session = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) {} };
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const btn = (label, cls, fn) => { const b = el("button", cls || "btn", label); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; };

  const dlg = el("dialog"); dlg.id = "account-dialog"; dlg.setAttribute("aria-label", "Your account");
  const inner = el("div", "d-inner"), body = el("div", "acct");
  const close = btn("×", "d-close", () => hide()); close.setAttribute("aria-label", "Close");
  inner.append(close, body); dlg.appendChild(inner); document.body.appendChild(dlg);
  const show = () => { if (!dlg.open) dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", ""); };
  const hide = () => { dlg.close ? dlg.close() : dlg.removeAttribute("open"); };

  function post(data) {
    return fetch(cfg.applyUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) }).then(r => r.json());
  }
  const authed = data => post(Object.assign({ email: session && session.email, token: session && session.token }, data)).then(r => { if (r.needLogin) { keep(null); profile = null; } return r; });

  function message(form) { const m = el("p", "apply-msg"); m.setAttribute("role", "status"); form.appendChild(m); return (t, bad) => { m.textContent = t; m.classList.toggle("err", !!bad); }; }
  function run(b, say, text, job) {
    b.disabled = true; say(text);
    return job().catch(() => say("We couldn't connect. Please check your internet and try again.", true)).then(() => { b.disabled = false; });
  }
  function field(label, input) { const d = el("div", "af-field"), l = el("label", "", label); input.id = "acct-" + input.name; l.htmlFor = input.id; d.append(l, input); return d; }
  function input(name, type, val) { const i = el("input"); i.name = name; i.type = type; if (val) i.value = val; return i; }

  function signInView() {
    body.textContent = "";
    body.append(el("h2", "", "Sign in or create your account"), el("p", "apply-note first", "For Stevens students. We email a 6-digit code to your @stevens.edu address. No password."));
    const f = el("form", "auto-form"); f.noValidate = true;
    const email = input("email", "email"); email.placeholder = "you@stevens.edu"; email.autocomplete = "email";
    const code = input("code", "text"); code.inputMode = "numeric"; code.maxLength = 6; code.autocomplete = "one-time-code";
    const codeField = field("6-digit code (check junk too)", code); codeField.hidden = true;
    const go = el("button", "btn", "Send my code"); go.type = "submit";
    const again = btn("Start again", "linklike", signInView); again.hidden = true;
    f.append(field("Stevens email", email), codeField, go, again);
    const say = message(f); body.appendChild(f);
    f.addEventListener("submit", ev => {
      ev.preventDefault(); if (go.disabled) return;
      const e = email.value.trim().toLowerCase();
      if (!/^[^\s@]+@stevens\.edu$/.test(e)) return say("Please use your @stevens.edu email.", true);
      if (codeField.hidden) return run(go, say, "Sending code…", () => post({ action: "sendCode", email: e }).then(r => {
        if (!r.ok) return say(r.error || "We couldn't send the code.", true);
        codeField.hidden = false; again.hidden = false; email.readOnly = true; go.textContent = "Verify"; say("Code sent to " + e); code.focus();
      }));
      run(go, say, "Checking…", () => post({ action: "login", email: e, code: code.value.trim() }).then(r => {
        if (!r.ok) return say(r.error || "Please try again.", true);
        keep({ email: e, token: r.token }); profile = r.profile; paintNav();
        if (profile && after) done(); else profileView();
      }));
    });
  }

  // crops to a square and shrinks, so only a small picture is uploaded
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const s = Math.min(img.width, img.height), c = el("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 256);
        g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", .85)); };
      img.onerror = rej; img.src = url;
    });
  }
  const read = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ name: f.name, data: String(r.result).split(",")[1] }); r.onerror = rej; r.readAsDataURL(f); });

  function profileView() {
    const p = profile || {};
    body.textContent = "";
    body.append(el("h2", "", "Your profile"), el("p", "apply-note first", session.email));
    const f = el("form", "auto-form"); f.noValidate = true;
    let photo = "", removePhoto = false;
    const circle = el("div", "avatar"), paint = src => { circle.style.backgroundImage = src ? "url(" + src + ")" : ""; circle.classList.toggle("empty", !src); };
    paint(p.photo);
    const pick = input("photo", "file"); pick.accept = "image/jpeg,image/png";
    const drop = btn("Remove photo", "linklike", () => { photo = ""; removePhoto = true; pick.value = ""; paint(""); });
    const name = input("name", "text", p.name), major = input("major", "text", p.major), phone = input("phone", "tel", p.phone), avail = input("availability", "text", p.availability);
    const year = el("select"); year.name = "year";
    [""].concat(YEARS).forEach(y => { const o = el("option", "", y || "Choose one"); o.value = y; o.selected = y === (p.year || ""); year.appendChild(o); });
    const resume = input("resume", "file"); resume.accept = ".pdf,.doc,.docx";
    const chips = el("fieldset", "interests"); chips.appendChild(el("legend", "", "Jobs I'm interested in"));
    INTERESTS.forEach(i => { const l = el("label"), c = input("interest", "checkbox", i); c.checked = (p.interests || []).includes(i); l.append(c, el("span", "", i)); chips.appendChild(l); });
    const go = el("button", "btn", "Save profile"); go.type = "submit";
    f.append(circle, field("Add your photo (optional, only sent if you choose to include it)", pick), drop, field("Full name", name), field("Class year", year), field("Major", major),
      field("Phone (optional)", phone), field("When can you work? (optional)", avail),
      field(p.resumeName ? "Resume saved: " + p.resumeName + " (choose a file to replace it)" : "Resume (PDF or Word, up to 10 MB)", resume), chips,
      el("p", "apply-note", "We privately store your profile, photo and resume so you can apply quickly. Your resume and details go to a business only when you apply. Your photo is included only if you tick the box on that application. Your interests are never sent. You can delete your account here at any time."), go);
    const say = message(f); body.appendChild(f);
    pick.addEventListener("change", () => { if (pick.files[0]) shrink(pick.files[0]).then(d => { photo = d; removePhoto = false; paint(d); }).catch(() => say("We couldn't read that picture. Try a JPG or PNG.", true)); });
    f.addEventListener("submit", ev => {
      ev.preventDefault(); if (go.disabled) return;
      const file = resume.files[0];
      if (name.value.trim().length < 2 || !year.value || major.value.trim().length < 2) return say("Please fill in your name, class year and major.", true);
      if (!file && !p.resumeName) return say("Please attach your resume.", true);
      if (file && (!/\.(pdf|docx?)$/i.test(file.name) || file.size > 10485760)) return say("Resume must be PDF or Word, up to 10 MB.", true);
      run(go, say, "Saving…", () => (file ? read(file) : Promise.resolve(null)).then(r => authed({ action: "saveProfile", name: name.value, year: year.value, major: major.value, phone: phone.value, availability: avail.value,
        interests: [...chips.querySelectorAll("input:checked")].map(c => c.value), resume: r, photo: photo.split(",")[1] || "", removePhoto: removePhoto })).then(r => {
          if (r.needLogin) return signInView();
          if (!r.ok) return say(r.error || "Something went wrong.", true);
          profile = r.profile; if (after) return done(); profileView(); body.querySelector(".apply-msg").textContent = "Saved.";
        }));
    });
    const out = btn("Sign out", "linklike", () => { keep(null); profile = null; paintNav(); hide(); });
    const del = btn("Delete my account", "linklike", () => {
      if (del.textContent === "Delete my account") { del.textContent = "Tap again to delete profile, photo and resume"; return; }
      run(del, say, "Deleting…", () => authed({ action: "deleteAccount" }).then(r => { if (!r.ok) return say(r.error, true); keep(null); profile = null; paintNav(); hide(); }));
    });
    const row = el("p", "apply-note"); row.append(out, " · ", del); body.appendChild(row);
  }

  function done() { const f = after; after = null; hide(); f(); }
  function open(then) {
    after = then || null; body.textContent = "Loading…"; show();
    if (!session) return signInView();
    authed({ action: "getProfile" }).then(r => { if (!r.ok) return signInView(); profile = r.profile; if (profile && after) done(); else profileView(); })
      .catch(() => { body.textContent = "We couldn't connect. Close this and try again."; });
  }

  const nav = document.querySelector('nav[aria-label="Main"]');
  const link = el("a", "", "Sign in"); link.href = "#"; nav.appendChild(link);
  link.addEventListener("click", e => { e.preventDefault(); open(); });
  function paintNav() { link.textContent = session ? "My account" : "Sign in"; }
  paintNav();

  // the Apply area inside a job window
  function applyBox(j, employer, log) {
    const box = el("div", "apply-flow"), form = el("div", "auto-form");
    box.append(el("p", "apply-note first", "Apply with your saved profile and resume. Replies go to your Stevens email."), form);
    const about = el("textarea"); about.name = "about"; about.rows = 3; about.maxLength = 1200;
    const go = btn(session ? "Apply now" : "Sign in to apply");
    const photoRow = el("label", "photo-opt"), withPhoto = input("withPhoto", "checkbox");
    photoRow.append(withPhoto, el("span", "", "Include my profile photo with this application (optional)")); photoRow.hidden = true;
    form.append(field("Note to the business (optional)", about), photoRow, go);
    const say = message(form);
    function send() {
      run(go, say, "Sending…", () => authed({ action: "apply", role: j.Role || "", business: j.Business || "", employer: employer.toLowerCase(), about: about.value.trim(), includePhoto: !photoRow.hidden && withPhoto.checked }).then(r => {
        if (r.needLogin || r.needProfile) { say(r.error, true); paintNav(); return open(send); }
        if (!r.ok) return say(r.error || "Something went wrong.", true);
        const p = profile || {};
        log(j, employer, { name: p.name || "", email: session.email, year: p.year || "", major: p.major || "", phone: p.phone || "", avail: p.availability || "", about: about.value.trim() }, "Automatic (sent)");
        go.hidden = true; say((j.Business || "The business") + " got your application and resume.");
      }));
    }
    // first tap checks the account, then shows who is applying before anything is sent
    let ready = false;
    function confirmStep() { authed({ action: "getProfile" }).then(r => { if (!r.ok || !r.profile) return; profile = r.profile; ready = true; paintNav(); photoRow.hidden = !profile.photo; go.textContent = "Apply in one click"; say("Applying as " + profile.name + " with " + profile.resumeName); }).catch(() => {}); }
    go.addEventListener("click", () => { if (ready && session) send(); else open(() => { form.isConnected && confirmStep(); }); });
    if (session) confirmStep();
    return box;
  }
  window.ATBAccount = { applyBox: applyBox, open: open };
})();
