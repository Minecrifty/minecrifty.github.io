/* Minecrifty Web — cuentas (iniciar sesión / registrarse / menú de usuario) con Supabase Auth.
 * Se activa solo si assets/js/config.js tiene "supabase.url" y "supabase.anonKey".
 * El SDK se carga desde el CDN (jsDelivr, versión fija) únicamente cuando hay configuración.
 * Expone window.MCAuth para que profile.js use la sesión y el cliente. */
(function () {
  "use strict";

  var cfg = (window.SITE_CONFIG && window.SITE_CONFIG.supabase) || {};
  var configured = !!(cfg.url && cfg.anonKey);
  var SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  var HINT_KEY = "mc.hint";
  var dict = window.I18N || {};
  var client = null;
  var user = null;
  var profile = null;
  var profileFailed = false; // la última carga del perfil falló (no confundir con "aún no tiene fila")
  var resolved = false;      // ya se supo si hay sesión o no
  var hint = readHint();     // nombre/foto guardados para pintar el círculo sin parpadeo
  var mode = "login";        // "login" | "signup" | "recover"
  var modal = null;
  var lastFocus = null;
  var busy = false;
  var menu = null;
  var admin = false;         // solo decide si se muestra "Skins" y "Progreso" en el menú; el permiso real lo da Supabase
  var BASE = document.currentScript.src.replace(/assets\/js\/auth\.js.*$/, "");

  function lang() { return (document.documentElement.lang || "es").indexOf("en") === 0 ? "en" : "es"; }
  function t(key) {
    var l = lang();
    if (dict[l] && dict[l][key] != null) return dict[l][key];
    if (dict.es && dict.es[key] != null) return dict.es[key];
    return key;
  }
  // Supabase exige un correo por cuenta: las que se crean sin correo usan uno interno que no existe y nunca se muestra
  var NO_MAIL = "@sin-correo.minecrifty.invalid";
  function realEmail(u) {
    var e = String((u && u.email) || "");
    return e.slice(-NO_MAIL.length) === NO_MAIL ? "" : e;
  }
  function placeholderEmail() {
    var b = new Uint8Array(16);
    window.crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (n) { return ("0" + n.toString(16)).slice(-2); }).join("") + NO_MAIL;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* ---------------- Modal ---------------- */
  function buildModal() {
    modal = el("div", "auth-modal");
    modal.hidden = true;
    modal.innerHTML =
      '<div class="auth-backdrop" data-auth-close></div>' +
      '<div class="auth-wrap">' +
      '<div class="auth-stage" aria-hidden="true"></div>' +
      '<div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">' +
      '  <button type="button" class="auth-x" data-auth-close data-i18n-attr="aria-label:auth.close" aria-label="Cerrar">×</button>' +
      '  <div class="auth-tabs" role="tablist" data-only="login signup">' +
      '    <button type="button" role="tab" data-auth-tab="login" data-i18n="auth.login">Iniciar sesión</button>' +
      '    <button type="button" role="tab" data-auth-tab="signup" data-i18n="auth.signup">Registrarse</button>' +
      '  </div>' +
      '  <h2 id="auth-title" class="auth-title"></h2>' +
      '  <p class="auth-msg" role="status" aria-live="polite" hidden></p>' +
      '  <form class="auth-form" novalidate>' +
      '    <label class="auth-field" data-only="signup"><span data-i18n="auth.name">Nombre de usuario</span><input type="text" name="name" autocomplete="nickname" maxlength="32"></label>' +
      '    <label class="auth-field" data-only="signup"><span data-i18n="auth.gamertag">Nametag de Minecraft Bedrock</span><input type="text" name="gamertag" maxlength="20" autocomplete="off" spellcheck="false" required><small class="auth-hint" data-i18n="auth.gamertag.hint"></small></label>' +
      '    <div class="auth-field auth-skin" data-only="signup"><span data-i18n="auth.skin">Skin de Minecraft</span><div class="auth-skin-row"><button type="button" class="pf-btn" data-signup-skin data-i18n="profile.skin.upload">Subir skin</button><em class="auth-skin-name" data-signup-skin-name></em></div><input type="file" hidden accept="image/png" data-signup-skin-input></div>' +
      '    <label class="auth-field" data-only="login signup"><span data-email-label>Correo electrónico</span><input type="email" name="email" autocomplete="email" required></label>' +
      '    <label class="auth-field"><span data-i18n="auth.password">Contraseña</span><input type="password" name="password" minlength="8" autocomplete="current-password" required></label>' +
      '    <button type="submit" class="btn btn-primary auth-submit"></button>' +
      '  </form>' +
      '  <div class="auth-nomail" role="alertdialog" aria-labelledby="auth-nomail-title" aria-describedby="auth-nomail-text" hidden>' +
      '    <h3 id="auth-nomail-title" data-i18n="auth.nomail.title">¿Seguro que no quieres usar correo?</h3>' +
      '    <p id="auth-nomail-text" data-i18n="auth.nomail.text">Sin correo no hay forma de recuperar tu contraseña si la pierdes o se te olvida.</p>' +
      '    <button type="button" class="btn btn-primary auth-submit" data-nomail="back" data-i18n="auth.nomail.back">Poner un correo</button>' +
      '    <button type="button" class="auth-link" data-nomail="ok" data-i18n="auth.nomail.ok">Continuar sin correo</button>' +
      '  </div>' +
      '  <button type="button" class="auth-link" data-auth-forgot data-only="login" data-i18n="auth.forgot">¿Olvidaste tu contraseña?</button>' +
      '  <div class="auth-or mono" data-only="login signup"><span data-i18n="auth.or">o</span></div>' +
      '  <button type="button" class="auth-google" data-auth-google data-only="login signup"><svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.5-2.5A8.6 8.6 0 0 0 9 .4 8.6 8.6 0 0 0 1.4 5l2.9 2.3C5 5.1 6.9 3.6 9 3.6z"/><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.1-.2-1.6H9v3.1h4.8a4.1 4.1 0 0 1-1.8 2.7l2.8 2.2c1.7-1.5 2.8-3.8 2.8-6.4z"/><path fill="#FBBC05" d="M4.3 10.7a5.2 5.2 0 0 1 0-3.4L1.4 5a8.6 8.6 0 0 0 0 7.9l2.9-2.2z"/><path fill="#34A853" d="M9 17.6c2.3 0 4.2-.8 5.6-2.1l-2.8-2.2c-.8.5-1.7.8-2.8.8-2.1 0-3.9-1.4-4.7-3.3L1.4 12.9A8.6 8.6 0 0 0 9 17.6z"/></svg><span data-i18n="auth.google">Continuar con Google</span></button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(modal);

    modal.addEventListener("click", function (e) {
      if (e.target.closest("[data-auth-close]")) return closeModal();
      var tab = e.target.closest("[data-auth-tab]");
      if (tab) return setMode(tab.getAttribute("data-auth-tab"));
      if (e.target.closest("[data-auth-google]")) return googleSignIn();
      if (e.target.closest("[data-auth-forgot]")) return forgot();
      var nomail = e.target.closest("[data-nomail]");
      if (nomail) {
        var ok = nomail.getAttribute("data-nomail") === "ok";
        askNoMail(false);
        var f2 = modal.querySelector("form");
        if (ok) { noMailAccepted = true; f2.requestSubmit ? f2.requestSubmit() : f2.querySelector(".auth-submit").click(); noMailAccepted = false; }
        else f2.email.focus();
        return;
      }
      if (e.target.closest("[data-signup-skin]")) return modal.querySelector("[data-signup-skin-input]").click();
    });
    modal.querySelector("[data-signup-skin-input]").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      pickSkin(file);
    });
    modal.querySelector("form").addEventListener("submit", submit);
    if (window.MCChar) MCChar.mount(modal.querySelector(".auth-stage"));
    var form = modal.querySelector("form"), idleTimer = 0;
    form.addEventListener("focusin", function (e) {
      clearTimeout(idleTimer);
      var n = e.target.name;
      if (window.MCChar) MCChar.setState(n === "email" ? "curious" : n === "password" ? "closed" : "idle");
    });
    form.addEventListener("focusout", function () {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { if (window.MCChar) MCChar.setState("idle"); }, 0);
    });
    modal.addEventListener("keydown", trapFocus);
  }

  function trapFocus(e) {
    if (e.key !== "Tab") return;
    var f = Array.prototype.filter.call(
      modal.querySelectorAll("button, input, [href]"),
      function (n) { return !n.disabled && n.offsetParent !== null; }
    );
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function applyModalText() {
    if (!modal) return;
    modal.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    modal.querySelectorAll("[data-i18n-attr]").forEach(function (n) {
      n.getAttribute("data-i18n-attr").split(",").forEach(function (p) {
        var kv = p.split(":"); n.setAttribute(kv[0], t(kv[1]));
      });
    });
    var titles = { login: "auth.title.login", signup: "auth.title.signup", recover: "auth.title.recover" };
    var submits = { login: "auth.login", signup: "auth.signup", recover: "auth.recover.save" };
    modal.querySelector("[data-email-label]").textContent = t(mode === "login" ? "auth.identifier" : mode === "signup" ? "auth.email.optional" : "auth.email");
    modal.querySelector(".auth-title").textContent = t(titles[mode]);
    modal.querySelector("form .auth-submit").textContent = t(submits[mode]);
  }

  function setMode(m) {
    mode = m;
    modal.querySelectorAll("[data-auth-tab]").forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-auth-tab") === m ? "true" : "false");
    });
    modal.querySelectorAll("[data-only]").forEach(function (n) { n.hidden = n.getAttribute("data-only").split(" ").indexOf(m) < 0; });
    modal.querySelector('[name="password"]').autocomplete = m === "login" ? "current-password" : "new-password";
    // Al iniciar sesión el campo acepta usuario o correo; al registrarse solo correo
    var idField = modal.querySelector('[name="email"]');
    idField.type = m === "login" ? "text" : "email";
    idField.autocomplete = m === "login" ? "username" : "email";
    idField.required = m === "login";
    modal.querySelector(".auth-form").setAttribute("data-mode", m);
    showMsg("");
    askNoMail(false);
    applyModalText();
  }

  // Aviso previo a crear una cuenta sin correo: tapa el formulario (sin borrarlo) hasta que se elija una opción
  var noMailAccepted = false;
  function askNoMail(on) {
    var box = modal.querySelector(".auth-nomail");
    if (!on && box.hidden) return;
    box.hidden = !on;
    modal.querySelectorAll(".auth-tabs, .auth-title, .auth-form, .auth-or, .auth-google").forEach(function (n) {
      n.style.display = on ? "none" : "";
    });
    if (on) box.querySelector('[data-nomail="back"]').focus();
  }

  function showMsg(text, kind) {
    var p = modal.querySelector(".auth-msg");
    p.textContent = text || "";
    p.hidden = !text;
    p.className = "auth-msg" + (kind ? " is-" + kind : "");
  }

  function openModal(m) {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.documentElement.classList.add("auth-open");
    setMode(m);
    var form = modal.querySelector("form");
    var off = !configured;
    Array.prototype.forEach.call(modal.querySelectorAll("input, .auth-submit, [data-auth-google], [data-auth-forgot]"), function (n) { n.disabled = off; });
    if (off) showMsg(t("auth.notconfigured"), "error");
    var first = form.querySelector(m === "signup" ? '[name="name"]' : m === "recover" ? '[name="password"]' : '[name="email"]');
    setTimeout(function () { (off ? modal.querySelector(".auth-x") : first).focus(); }, 30);
    if (configured) loadSdk();
    if (window.MCChar) { MCChar.setState("idle"); MCChar.start(); }
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    askNoMail(false);
    document.documentElement.classList.remove("auth-open");
    if (window.MCChar) MCChar.reset();
    modal.querySelector("form").reset();
    if (!user) signupSkin = null;
    modal.querySelector("[data-signup-skin-name]").textContent = signupSkin ? modal.querySelector("[data-signup-skin-name]").textContent : "";
    // Al salir de "nueva contraseña" se vuelve a revisar que el perfil esté completo
    if (mode === "recover") { mode = "login"; setTimeout(enforceProfile, 0); }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  /* ---------------- Supabase ---------------- */
  var sdkPromise = null;
  function loadScript(src) {
    return new Promise(function (ok, fail) {
      var el2 = document.createElement("script");
      el2.src = src; el2.async = true;
      el2.onload = ok; el2.onerror = function () { fail(new Error("sdk")); };
      document.head.appendChild(el2);
    });
  }
  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = loadScript(SDK)
      .then(function () {
        client = window.supabase.createClient(cfg.url, cfg.anonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        client.auth.onAuthStateChange(onAuthChange);
        return client;
      })
      .catch(function (e) { sdkPromise = null; throw e; });
    return sdkPromise;
  }

  // No se llama a Supabase dentro del propio callback (puede bloquearse): se difiere un tick.
  function onAuthChange(event, session) {
    setTimeout(function () {
      var next = (session && session.user) || null;
      var changed = (next && next.id) !== (user && user.id);
      user = next;
      resolved = true;
      if (!user) { profile = null; saveHint(); }
      else if (changed || !profile) { profile = null; loadProfile(); }
      if (changed || !user) { admin = false; checkAdmin(); }
      renderUser();
      if (event === "PASSWORD_RECOVERY") openModal("recover");
      document.dispatchEvent(new CustomEvent("authchange", { detail: { user: user } }));
    }, 0);
  }

  function checkAdmin() {
    if (!client || !user) return;
    var uid = user.id;
    client.rpc("es_admin").then(function (res) {
      if (user && user.id === uid) { admin = res.data === true; renderUser(); }
    }, function () {});
  }

  var loading = null, loadingUid = null;
  function loadProfile() {
    if (!client || !user) return Promise.resolve(null);
    var uid = user.id;
    if (loading && loadingUid === uid) return loading;   // evita que dos cargas a la vez se pisen
    loadingUid = uid;
    var done = function (v) { if (loadingUid === uid) loading = null; return v; };
    loading = client.from("profiles").select("*").eq("id", uid).maybeSingle().then(function (res) {
      if (!user || user.id !== uid) return null;
      if (res.error) throw res.error;
      profile = res.data || null;
      profileFailed = false;
      saveHint();
      renderUser();
      document.dispatchEvent(new CustomEvent("profilechange", { detail: { profile: profile } }));
      return finishSignup().then(function () { enforceProfile(); return profile; });
    }).catch(function () { profileFailed = true; return null; }).then(done);
    return loading;
  }

  // Nametag y skin son obligatorios sin importar cómo se creó la cuenta (correo o Google)
  function enforceProfile() {
    if (!user || profileFailed) return;                        // sin poder leer el perfil no se sabe qué falta
    if (modal && !modal.hidden && mode === "recover") return;  // primero que termine de cambiar la contraseña
    if (profile && profile.bedrock_gamertag && profile.skin_url) return;
    if (/\/privacidad\//.test(location.pathname)) return;      // el aviso de privacidad se puede leer siempre
    closeModal();
    document.dispatchEvent(new CustomEvent("profilerequired"));
  }

  // Al iniciar sesión o registrarse con éxito: el personaje festeja y luego se cierra el panel
  function celebrateAndClose() {
    if (!window.MCChar) return closeModal();
    return MCChar.celebrate(1900).then(closeModal);
  }

  function errText(e) {
    var code = (e && (e.code || e.error_code)) || "";
    var msg = (e && e.message) || "";
    var map = {
      invalid_credentials: "auth.err.credential",
      username_taken: "auth.err.usernametaken",
      nomail_unavailable: "auth.err.nomail",
      user_already_exists: "auth.err.inuse",
      email_exists: "auth.err.inuse",
      weak_password: "auth.err.weak",
      over_request_rate_limit: "auth.err.many",
      over_email_send_rate_limit: "auth.err.many",
      email_not_confirmed: "auth.err.unconfirmed",
      validation_failed: "auth.err.email",
      email_address_invalid: "auth.err.email",
      provider_disabled: "auth.err.disabled",
      signup_disabled: "auth.err.disabled"
    };
    if (map[code]) return t(map[code]);
    // Falta la función en la base de datos (no se ejecutó supabase/setup.sql, o la API aún no recargó el esquema) o no tiene permisos
    if (/^(PGRST202|PGRST301|42883|42501|404)$/.test(String(code)) || (e && e.status === 404)) return t("auth.err.setup");
    if (msg === "sdk" || (e && e.name === "AuthRetryableFetchError") || /failed to fetch|network/i.test(msg)) return t("auth.err.network");
    if (/invalid login credentials/i.test(msg)) return t("auth.err.credential");
    if (/already (been )?registered/i.test(msg)) return t("auth.err.inuse");
    if (/not confirmed/i.test(msg)) return t("auth.err.unconfirmed");
    if (/password.*(at least|weak|short)/i.test(msg)) return t("auth.err.weak");
    if (/rate limit|too many/i.test(msg)) return t("auth.err.many");
    return t("auth.err.generic");
  }

  function setBusy(b) {
    busy = b;
    modal.querySelectorAll(".auth-submit, [data-auth-google], [data-auth-forgot]").forEach(function (n) { n.disabled = b; });
  }

  function run(fn) {
    if (busy) return;
    showMsg("");
    setBusy(true);
    loadSdk().then(fn).catch(function (e) {
      if (window.console) console.error("[MCAuth]", e); // el detalle real queda en la consola (F12) para poder diagnosticar
      var m = errText(e);
      if (m) showMsg(m, "error");
    }).then(function () { setBusy(false); });
  }

  function redirectUrl() {
    return /^https?:/.test(location.origin) ? location.origin + location.pathname : undefined;
  }
  function check(res) { if (res && res.error) throw res.error; return res; }

  /* ---------------- Datos de Minecraft del registro (nametag y skin) ---------------- */
  var GAMERTAG_RE = /^[A-Za-z0-9][A-Za-z0-9 #]{0,19}$/;
  var SKIN_KEY = "mc_pending_skin";
  var SKIN_SIZES = [[64, 32], [64, 64], [128, 128]];
  var signupSkin = null;   // Blob PNG ya validado, elegido en el formulario de registro

  function pickSkin(file) {
    var nameEl = modal.querySelector("[data-signup-skin-name]");
    signupSkin = null; nameEl.textContent = "";
    if (!file) return;
    if (file.type !== "image/png") return showMsg(t("profile.err.skin"), "error");
    if (file.size > 250 * 1024) return showMsg(t("profile.err.skinsize"), "error");
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var w = img.naturalWidth, h = img.naturalHeight;
      if (!SKIN_SIZES.some(function (s) { return s[0] === w && s[1] === h; })) return showMsg(t("profile.err.skin"), "error");
      var c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0);
      c.toBlob(function (b) {
        if (!b) return showMsg(t("profile.err.skin"), "error");
        signupSkin = b; nameEl.textContent = file.name; showMsg("");
      }, "image/png");
    };
    img.onerror = function () { URL.revokeObjectURL(url); showMsg(t("profile.err.skin"), "error"); };
    img.src = url;
  }

  // Sin sesión todavía (falta confirmar el correo): la skin espera en este navegador hasta el primer inicio de sesión
  function stashSkin(email) {
    if (!signupSkin) return Promise.resolve();
    return new Promise(function (ok) {
      var r = new FileReader();
      r.onload = function () { try { localStorage.setItem(SKIN_KEY, JSON.stringify({ email: email.toLowerCase(), data: r.result })); } catch (e) {} ok(); };
      r.onerror = function () { ok(); };
      r.readAsDataURL(signupSkin);
    });
  }

  // Guarda en el perfil el nametag (y la skin) que se pidieron al registrarse
  function finishSignup() {
    if (!client || !user) return Promise.resolve();
    var uid = user.id;
    var tag = ((user.user_metadata || {}).gamertag || "").trim();
    var pending = null;
    try {
      var saved = JSON.parse(localStorage.getItem(SKIN_KEY) || "null");
      if (saved && saved.email === String(user.email || "").toLowerCase()) pending = saved.data;
    } catch (e) {}
    var blob = signupSkin;
    if (profile && profile.skin_url) blob = pending = null;   // no se reemplaza una skin que ya existe
    if (!blob && pending) {
      try {
        var bin = atob(pending.split(",")[1] || ""), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        blob = new Blob([arr], { type: "image/png" });
      } catch (e) { blob = null; }
    }
    var needTag = tag && GAMERTAG_RE.test(tag) && !(profile && profile.bedrock_gamertag);
    if (!needTag && !blob) return Promise.resolve();
    var fields = { id: uid, username: (profile && profile.username) || displayName() };
    if (profile && profile.avatar_url) fields.avatar_url = profile.avatar_url;
    if (needTag) fields.bedrock_gamertag = tag;
    var job = Promise.resolve();
    if (blob) {
      var path = uid + "/skin.png";
      job = client.storage.from("skins").upload(path, blob, { upsert: true, contentType: "image/png", cacheControl: "3600" }).then(function (res) {
        if (res.error) throw res.error;
        fields.skin_url = client.storage.from("skins").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
      });
    }
    return job.then(function () {
      return client.from("profiles").upsert(fields).select().single();
    }).then(function (res) {
      if (res.error) throw res.error;
      signupSkin = null;
      try { localStorage.removeItem(SKIN_KEY); } catch (e) {}
      if (user && user.id === uid) { profile = res.data; saveHint(); renderUser(); document.dispatchEvent(new CustomEvent("profilechange", { detail: { profile: profile } })); }
    }).catch(function () {});
  }

  // ¿Está libre ese nombre de usuario? Si la función aún no existe en Supabase, lo decide la base de datos al guardar.
  function usernameFree(name) {
    return client.rpc("username_available", { p_username: name }).then(function (res) {
      return res.error ? true : res.data !== false;
    }, function () { return true; });
  }

  function submit(e) {
    e.preventDefault();
    var f = e.target;
    var email = f.email.value.trim();
    var pass = f.password.value;
    var name = f.name.value.trim();

    if (mode === "recover") {
      if (pass.length < 8) return showMsg(t("auth.err.weak"), "error");
      return run(function () {
        return client.auth.updateUser({ password: pass }).then(check).then(function () {
          showMsg(t("auth.recover.ok"), "ok");
          f.reset();
          setTimeout(closeModal, 1400);
        });
      });
    }

    var emailOk = /^\S+@\S+\.\S+$/.test(email);

    if (mode === "login") {
      if (!email || !pass) return showMsg(t("auth.err.credential"), "error");
      if (email.indexOf("@") >= 0 && !emailOk) return showMsg(t("auth.err.email"), "error");
      return run(function () {
        // Con "@" es un correo. Si no, es un nombre de usuario: la base de datos entrega su correo solo si la contraseña es correcta.
        var getEmail = email.indexOf("@") >= 0
          ? Promise.resolve(email)
          : client.rpc("login_email", { p_username: email, p_password: pass }).then(check).then(function (res) {
              if (!res.data) throw { code: "invalid_credentials" };
              return res.data;
            });
        return getEmail.then(function (em) {
          return client.auth.signInWithPassword({ email: em, password: pass });
        }).then(check).then(celebrateAndClose);
      });
    }

    // Registro: el nombre de usuario es obligatorio; el correo es opcional
    if (!name || Array.from(name).length > 32 || name.indexOf("@") >= 0) return showMsg(t("auth.err.username"), "error");
    var gamertag = f.gamertag.value.trim();
    if (!GAMERTAG_RE.test(gamertag)) return showMsg(t("auth.err.gamertag"), "error");
    if (!signupSkin) return showMsg(t("auth.err.skin"), "error");
    if (email && !emailOk) return showMsg(t("auth.err.email"), "error");
    if (pass.length < 8) return showMsg(t("auth.err.weak"), "error");
    var noMail = !email;
    if (noMail && !noMailAccepted) return askNoMail(true);
    if (noMail) email = placeholderEmail();

    run(function () {
      // Sin correo hace falta supabase/sin-correo.sql: se comprueba antes para no dejar cuentas a medias
      var ready = noMail
        ? client.rpc("sin_correo_listo").then(function (res) { if (res.error || res.data !== true) throw { code: "nomail_unavailable" }; })
        : Promise.resolve();
      return ready.then(function () { return usernameFree(name); }).then(function (free) {
        if (!free) throw { code: "username_taken" };
        return client.auth.signUp({
          email: email,
          password: pass,
          options: { data: { username: name, gamertag: gamertag }, emailRedirectTo: redirectUrl() }
        });
      }).then(check).then(function (res) {
        var d = res.data || {};
        // Con la confirmación por correo activada, un correo ya registrado devuelve un usuario sin identidades
        if (d.user && d.user.identities && d.user.identities.length === 0) throw { code: "user_already_exists" };
        if (d.session) return finishSignup().then(celebrateAndClose);
        // Sin correo no hay nada que confirmar: se entra directamente
        if (noMail) return client.auth.signInWithPassword({ email: email, password: pass }).then(check).then(celebrateAndClose);
        stashSkin(email).then(function () { showMsg(t("auth.confirm.sent"), "ok"); });
      });
    });
  }

  function googleSignIn() {
    run(function () {
      return client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectUrl() } }).then(check);
    });
  }

  function forgot() {
    var email = modal.querySelector('[name="email"]').value.trim();
    if (!email || email.indexOf("@") < 0) return showMsg(t("auth.reset.needemail"), "error");
    run(function () {
      return client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() }).then(check).then(function () {
        showMsg(t("auth.reset.sent"), "ok");
      });
    });
  }

  /* ---------------- Círculo de usuario y menú ---------------- */
  function readHint() {
    try { return JSON.parse(localStorage.getItem(HINT_KEY) || "null"); } catch (e) { return null; }
  }
  function saveHint() {
    try {
      if (user) {
        hint = { n: displayName(), a: (profile && profile.avatar_url) || "" };
        localStorage.setItem(HINT_KEY, JSON.stringify(hint));
      } else {
        hint = null;
        localStorage.removeItem(HINT_KEY);
      }
    } catch (e) {}
  }

  function displayName() {
    if (profile && profile.username) return profile.username;
    if (user) {
      var m = user.user_metadata || {};
      return m.username || m.full_name || m.name || realEmail(user).split("@")[0] || "?";
    }
    return (hint && hint.n) || "?";
  }
  function initial(name) {
    var c = Array.from(String(name || "?").trim())[0] || "?";
    return c.toUpperCase();
  }
  // Foto si existe; si no (o si falla al cargar), la inicial del usuario
  function paintAvatar(node, name, url) {
    node.textContent = "";
    if (url) {
      var img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.onerror = function () { paintAvatar(node, name, ""); };
      img.src = url;
      node.appendChild(img);
    } else {
      node.textContent = initial(name);
    }
  }

  function buildMenu() {
    var bar = document.querySelector(".site-header .bar");
    if (!bar || menu) return;
    menu = el("div", "user-menu");
    menu.hidden = true;
    menu.innerHTML =
      '<button type="button" class="user-btn" aria-haspopup="menu" aria-expanded="false" data-i18n-attr="aria-label:user.menu" aria-label="Menú de usuario"><span class="avatar"></span></button>' +
      '<div class="user-pop" role="menu" hidden>' +
      '  <div class="user-pop-head"><strong class="user-pop-name"></strong><small class="user-pop-email"></small></div>' +
      '  <button type="button" role="menuitem" data-user="profile" data-i18n="user.profile">Perfil</button>' +
      '  <button type="button" role="menuitem" data-user="skins" hidden>Skins</button>' +
      '  <button type="button" role="menuitem" data-user="progreso" hidden>Progreso de CriftyVerse</button>' +
      '  <button type="button" role="menuitem" data-user="logout" data-i18n="auth.logout">Cerrar sesión</button>' +
      '</div>';
    bar.insertBefore(menu, bar.querySelector(".nav-toggle"));

    var btn = menu.querySelector(".user-btn");
    btn.addEventListener("click", function () { togglePop(); });
    menu.querySelector(".user-pop").addEventListener("click", function (e) {
      var b = e.target.closest("[data-user]");
      if (!b) return;
      togglePop(false);
      if (b.getAttribute("data-user") === "logout") signOut();
      else if (b.getAttribute("data-user") === "skins") location.href = BASE + "skins/";
      else if (b.getAttribute("data-user") === "progreso") location.href = BASE + "progreso/";
      else if (window.MCProfile) window.MCProfile.open();
    });
    document.addEventListener("click", function (e) { if (menu && !menu.contains(e.target)) togglePop(false); });
    menu.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { togglePop(false); btn.focus(); }
    });
    applyMenuText();
  }

  function togglePop(open) {
    if (!menu) return;
    var pop = menu.querySelector(".user-pop");
    var btn = menu.querySelector(".user-btn");
    var show = open == null ? pop.hidden : open;
    pop.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
    if (show) {
      var hd = document.querySelector(".site-header");
      var tg = document.querySelector(".nav-toggle");
      if (hd && tg && hd.classList.contains("nav-open")) tg.click();
    }
  }

  function applyMenuText() {
    if (!menu) return;
    menu.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    menu.querySelectorAll("[data-i18n-attr]").forEach(function (n) {
      n.getAttribute("data-i18n-attr").split(",").forEach(function (p) {
        var kv = p.split(":"); n.setAttribute(kv[0], t(kv[1]));
      });
    });
  }

  function signOut() {
    user = null; profile = null; admin = false; saveHint(); renderUser();
    if (client) client.auth.signOut().catch(function () {});
  }

  function renderUser() {
    // Mientras no se sabe si la sesión sigue activa, se usa lo guardado para evitar el parpadeo
    var active = !!user || (!resolved && !!hint && configured);
    document.documentElement.classList.toggle("has-user", active);
    updateDownloadNotes(active);
    if (!menu) return;
    menu.hidden = !active;   // no depende solo del CSS: sin sesión el círculo nunca se muestra
    var name = displayName();
    var url = (profile && profile.avatar_url) || (!user && !resolved && hint && hint.a) || "";
    paintAvatar(menu.querySelector(".avatar"), name, url);
    menu.querySelector(".user-pop-name").textContent = name;
    menu.querySelector(".user-pop-email").textContent = realEmail(user);
    menu.querySelector('[data-user="skins"]').hidden = !(user && admin);
    menu.querySelector('[data-user="progreso"]').hidden = !(user && admin);
    if (!active) togglePop(false);
  }

  /* ---------------- Descargas (requieren sesión) ----------------
     Un enlace con data-download solo se abre con la sesión iniciada; si no, se abre el panel de acceso.
     Ojo: esto es una guía para el usuario, no una protección. Para proteger el archivo de verdad hay que
     servirlo desde un bucket privado de Supabase (URL firmada). */
  function updateDownloadNotes(active) {
    document.querySelectorAll("[data-dl-note]").forEach(function (n) {
      var key = active ? "ttt.dl.ready" : "ttt.dl.login";
      n.setAttribute("data-i18n", key);
      n.textContent = t(key);
    });
  }

  function askLoginForDownload() {
    openModal("login");
    if (configured) showMsg(t("auth.dl"));
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest("[data-download]");
    if (!link || user) return;          // con sesión, el enlace se abre con normalidad
    e.preventDefault();
    // La sesión guardada aún se está restaurando: se espera un momento antes de pedir que inicie sesión
    if (!resolved && configured && (hint || hasStoredSession())) {
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        document.removeEventListener("authchange", finish);
        if (user) window.open(link.href, "_blank", "noopener");
        else askLoginForDownload();
      };
      document.addEventListener("authchange", finish);
      setTimeout(finish, 4000);
      loadSdk().catch(finish);
      return;
    }
    askLoginForDownload();
  });

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-auth]");
    if (!b || b.closest(".auth-modal")) return;
    var a = b.getAttribute("data-auth");
    if (a === "login" || a === "signup") {
      var hd = document.querySelector(".site-header");
      var tg = document.querySelector(".nav-toggle");
      if (hd && tg && hd.classList.contains("nav-open")) tg.click();
      openModal(a);
    }
  });

  document.addEventListener("langchange", function () { applyModalText(); applyMenuText(); renderUser(); });

  window.MCAuth = {
    open: openModal,
    configured: configured,
    ready: function () { return loadSdk(); },
    client: function () { return client; },
    user: function () { return user; },
    profile: function () { return profile; },
    displayName: displayName,
    realEmail: realEmail,
    initial: initial,
    paintAvatar: paintAvatar,
    setProfile: function (p) { profile = p; saveHint(); renderUser(); },
    reloadProfile: loadProfile,
    signOut: signOut,
    profileFailed: function () { return profileFailed; },
    t: t
  };

  buildMenu();
  renderUser();
  // Restaurar la sesión solo si hace falta: el SDK de Supabase (~170 KB) no se descarga para quien nunca inició sesión.
  // Se carga de inmediato al volver de Google o de un enlace de correo, en reposo si ya había una sesión guardada,
  // y bajo demanda al abrir el panel de acceso o el perfil.
  function hasStoredSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        if (/^sb-.+-auth-token/.test(localStorage.key(i))) return true;
      }
    } catch (e) {}
    return false;
  }
  if (configured) {
    var failSdk = function () { resolved = true; renderUser(); };
    if (/[?&#](code|access_token|refresh_token|error_description|type)=/.test(location.search + location.hash)) {
      loadSdk().catch(failSdk);
    } else if (hint || hasStoredSession()) {
      var restore = function () { loadSdk().catch(failSdk); };
      if ("requestIdleCallback" in window) requestIdleCallback(restore, { timeout: 2000 });
      else setTimeout(restore, 800);
    } else {
      resolved = true;
      renderUser();
    }
  }
})();
