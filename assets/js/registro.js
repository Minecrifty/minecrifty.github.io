/* Registro a eventos: /registrarse-evento/ y /registrarse-evento/<evento>/ (base de datos: supabase/eventos.sql) */
(function () {
  "use strict";
  var A = window.MCAuth;
  var gate = document.querySelector("[data-reg-gate]"), content = document.querySelector("[data-reg-content]");
  if (!A || !gate || !content) return;

  var DISCORD = "https://discord.gg/geG6v68TKf";
  var EVENTO = document.body.getAttribute("data-evento");   // vacío en la lista
  var SIZES = [[64, 32], [64, 64], [128, 128]];
  var TAG_RE = /^[A-Za-z0-9][A-Za-z0-9 #]{0,19}$/;
  var t = A.t;
  var estado = null, mio = null, formDlg = null, listDlg = null, skin = null, busy = false, waiting = true;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function setKey(node, key) { node.setAttribute("data-i18n", key); node.textContent = t(key); }

  /* ---------------- Sesión ---------------- */
  function show() {
    var user = A.user();
    content.hidden = !user;
    gate.hidden = !!user;
    var msg = gate.querySelector("[data-reg-gatemsg]");
    setKey(msg, !A.configured ? "auth.notconfigured" : waiting ? "reg.loading" : "reg.gate");
    gate.querySelector(".reg-row").hidden = !user && (waiting || !A.configured);
    if (!user) {
      estado = mio = null;
      if (formDlg) formDlg.close();
      if (listDlg) listDlg.close();
    }
  }
  document.addEventListener("authchange", function () { waiting = false; show(); if (A.user()) load(); });

  var stored = false;
  try { stored = Object.keys(localStorage).some(function (k) { return /^sb-.+-auth-token/.test(k); }); } catch (e) {}
  if (stored && A.configured) {
    A.ready().catch(function () { waiting = false; show(); });
    setTimeout(function () { if (waiting) { waiting = false; show(); if (A.user()) load(); } }, 5000);
  } else waiting = false;
  show();
  if (A.user()) load();

  /* ---------------- Cupos ---------------- */
  function rpc(name, args) {
    return A.client().rpc(name, args).then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    });
  }

  function load() {
    if (!EVENTO || !A.user()) return Promise.resolve();
    return rpc("evento_estado", { p_evento: EVENTO }).then(function (rows) {
      estado = rows && rows[0];
      if (!estado) throw new Error("sin evento");
      paint();
    }).catch(function () {
      estado = null;
      paint();
      pageMsg("reg.err.load");
    });
  }

  function pageMsg(key) {
    var m = document.querySelector("[data-reg-msg]");
    if (!m) return;
    m.hidden = !key;
    if (key) setKey(m, key);
  }

  function paint() {
    var p = document.querySelector("[data-reg-players]"), s = document.querySelector("[data-reg-subs]");
    var b = document.querySelector("[data-reg-open]"), v = document.querySelector("[data-reg-list]");
    p.textContent = (estado ? estado.jugadores : "–") + " / " + (estado ? estado.max_jugadores : 32);
    s.textContent = (estado ? estado.suplentes : "–") + " / " + (estado ? estado.max_suplentes : 10);
    v.disabled = !estado;
    var full = estado && estado.jugadores + estado.suplentes >= estado.max_jugadores + estado.max_suplentes;
    var key = !estado ? "reg.register" : !estado.abierto ? "reg.closed" : estado.registrado ? "reg.edit" : full ? "reg.full" : "reg.register";
    setKey(b, key);
    b.disabled = !estado || !estado.abierto || (full && !estado.registrado);
    if (estado) pageMsg("");
  }

  if (!EVENTO) return;

  /* ---------------- Cabeza de la skin ---------------- */
  function head(canvas, img) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = w / 64;
    canvas.width = canvas.height = 8 * k;
    var x = canvas.getContext("2d");
    x.imageSmoothingEnabled = false;
    x.drawImage(img, 8 * k, 8 * k, 8 * k, 8 * k, 0, 0, 8 * k, 8 * k);
    if (h === w) x.drawImage(img, 40 * k, 8 * k, 8 * k, 8 * k, 0, 0, 8 * k, 8 * k); // capa exterior
  }
  function loadImage(src, cors) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.onload = function () { ok(img); };
      img.onerror = function () { fail(new Error("img")); };
      img.src = src;
    });
  }
  // cualquier PNG de skin → Blob limpio (solo píxeles)
  function toSkin(img) {
    var w = img.naturalWidth, h = img.naturalHeight;
    if (!SIZES.some(function (s) { return s[0] === w && s[1] === h; })) return Promise.reject(new Error("size"));
    var c = el("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0);
    return new Promise(function (ok, fail) { c.toBlob(function (b) { b ? ok({ blob: b, img: c }) : fail(new Error("blob")); }, "image/png"); });
  }

  /* ---------------- Ventanas ---------------- */
  function dialog(titleKey) {
    var d = el("dialog", "reg-dlg");
    var x = el("button", "reg-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", t("auth.close"));
    x.addEventListener("click", function () { d.close(); });
    var h = el("h2");
    setKey(h, titleKey);
    d.append(x, h);
    document.body.appendChild(d);
    return d;
  }

  /* ---- Formulario de registro ---- */
  function field(form, name, key, opts) {
    var l = el("label", "auth-field"), s = el("span"), i = el("input");
    setKey(s, key);
    i.name = name; i.type = "text"; i.autocomplete = "off"; i.spellcheck = false;
    Object.keys(opts).forEach(function (k) { i.setAttribute(k, opts[k]); });
    l.append(s, i);
    form.appendChild(l);
    return i;
  }

  function buildForm() {
    formDlg = dialog("reg.form.title");
    var f = el("form"), msg = el("p", "auth-msg is-error");
    f.noValidate = true; msg.hidden = true; msg.setAttribute("role", "alert");
    formDlg.append(msg, f);
    field(f, "gamertag", "profile.gamertag", { maxlength: 20, required: "" });

    var box = el("div", "auth-field"), lab = el("span"), row = el("div", "reg-skin");
    setKey(lab, "profile.skin");
    var cv = el("canvas"), up = el("button", "pf-btn"), file = el("input");
    cv.width = cv.height = 8;
    up.type = "button"; setKey(up, "profile.skin.upload");
    file.type = "file"; file.accept = "image/png"; file.hidden = true;
    var hint = el("small", "auth-hint");
    setKey(hint, "profile.skin.hint");
    row.append(cv, up, file);
    box.append(lab, row, hint);
    f.appendChild(box);
    up.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var picked = file.files[0];
      file.value = "";
      if (!picked) return;
      if (picked.type !== "image/png" || picked.size > 250 * 1024) return error("profile.err.skin");
      var url = URL.createObjectURL(picked);
      loadImage(url).then(toSkin).then(function (s) { setSkin(s); error(""); })
        .catch(function () { error("profile.err.skin"); })
        .then(function () { URL.revokeObjectURL(url); });
    });

    field(f, "discord", "reg.discord", { maxlength: 37, required: "", placeholder: "usuario" });
    field(f, "youtube", "reg.youtube", { maxlength: 160, placeholder: "@canal" });
    field(f, "twitch", "reg.twitch", { maxlength: 90, placeholder: "usuario" });
    var note = el("small", "auth-hint");
    setKey(note, "reg.visible");
    var ok = el("button", "btn btn-primary auth-submit"), cancel = el("button", "pf-btn pf-btn-quiet");
    ok.type = "submit"; setKey(ok, "reg.done");
    cancel.type = "button"; cancel.setAttribute("data-reg-cancel", ""); setKey(cancel, "reg.cancel");
    f.append(note, ok, cancel);
    f.addEventListener("submit", submit);
    cancel.addEventListener("click", unregister);

    var done = el("div", "reg-done"), title = el("p"), join = el("p"), a = el("a", "btn btn-primary");
    title.setAttribute("data-reg-result", "");
    setKey(join, "reg.join");
    a.href = DISCORD; a.target = "_blank"; a.rel = "noopener"; setKey(a, "reg.joinbtn");
    done.append(title, join, a);
    done.hidden = true;
    formDlg.appendChild(done);
  }

  function error(key) {
    var m = formDlg.querySelector(".auth-msg");
    m.hidden = !key;
    if (key) setKey(m, key);
  }
  function setSkin(s) {
    skin = s;
    var cv = formDlg.querySelector("canvas");
    if (s) head(cv, s.img);
    else { cv.width = cv.height = 8; }
  }

  function openForm() {
    if (!formDlg) buildForm();
    var f = formDlg.querySelector("form"), p = A.profile() || {};
    f.reset(); f.hidden = false;
    formDlg.querySelector(".reg-done").hidden = true;
    error(""); setSkin(null);
    f.querySelector("[data-reg-cancel]").hidden = !estado.registrado;
    formDlg.showModal();
    // si ya está registrado se rellena con sus datos; si no, con los de su perfil
    var prev = estado.registrado ? rpc("evento_jugadores", { p_evento: EVENTO }).then(function (rows) {
      return rows.filter(function (r) { return r.es_mio; })[0];
    }) : Promise.resolve(null);
    prev.catch(function () { return null; }).then(function (r) {
      mio = r;
      var d = r || { gamertag: p.bedrock_gamertag, skin_url: p.skin_url };
      ["gamertag", "discord", "youtube", "twitch"].forEach(function (n) { if (!f[n].value) f[n].value = d[n] || ""; });
      if (d.skin_url && !skin) loadImage(d.skin_url, true).then(toSkin).then(function (s) { if (!skin) setSkin(s); }).catch(function () {});
    });
  }

  // acepta el enlace completo o solo el nombre del canal
  function social(value, kind) {
    var v = value.trim();
    if (!v) return "";
    if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be|twitch\.tv)\//i.test(v)) v = "https://" + v.replace(/^https?:\/\//i, "");
    else if (/^@?[\w.\-]{2,60}$/.test(v)) v = kind === "youtube" ? "https://www.youtube.com/@" + v.replace(/^@/, "") : "https://www.twitch.tv/" + v.replace(/^@/, "");
    else return null;
    var ok = kind === "youtube" ? /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\/[^\s<>"]{1,150}$/ : /^https:\/\/(www\.)?twitch\.tv\/[^\s<>"]{1,80}$/;
    return ok.test(v) ? v : null;
  }

  function setBusy(b) {
    busy = b;
    formDlg.querySelectorAll("form button, form input").forEach(function (n) { n.disabled = b; });
  }

  function errorKey(e) {
    var m = (e && e.message) || "";
    if (/lleno/.test(m)) return "reg.err.full";
    if (/cerrado/.test(m)) return "reg.err.closed";
    if ((e && e.code) === "23505") return "reg.err.tag";
    return "reg.err.save";
  }

  function submit(e) {
    e.preventDefault();
    if (busy || !A.user()) return;
    var f = e.target;
    var tag = f.gamertag.value.trim(), discord = f.discord.value.trim();
    var yt = social(f.youtube.value, "youtube"), tw = social(f.twitch.value, "twitch");
    if (!TAG_RE.test(tag)) return error("profile.err.gamertag");
    if (!skin) return error("reg.err.skin");
    if (discord.length < 2 || /[<>]/.test(discord)) return error("reg.err.discord");
    if (yt === null || tw === null) return error("reg.err.social");
    error("");
    setBusy(true);
    // la skin del evento se guarda aparte: cambiar la del perfil no la modifica
    var path = A.user().id + "/evento-" + EVENTO + ".png", bucket = A.client().storage.from("skins");
    bucket.upload(path, skin.blob, { upsert: true, contentType: "image/png", cacheControl: "3600" }).then(function (r) {
      if (r.error) throw r.error;
      var url = bucket.getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
      return rpc("evento_registrar", { p_evento: EVENTO, p_gamertag: tag, p_discord: discord, p_youtube: yt, p_twitch: tw, p_skin_url: url });
    }).then(function (puesto) {
      var sub = puesto > estado.max_jugadores, res = formDlg.querySelector("[data-reg-result]");
      res.textContent = t(sub ? "reg.ok.sub" : "reg.ok.player").replace("{n}", sub ? puesto - estado.max_jugadores : puesto);
      f.hidden = true;
      formDlg.querySelector(".reg-done").hidden = false;
      return load();
    }).catch(function (err) {
      error(errorKey(err));
      load();
    }).then(function () { setBusy(false); });
  }

  function unregister() {
    if (busy || !confirm(t("reg.cancel.confirm"))) return;
    setBusy(true);
    rpc("evento_cancelar", { p_evento: EVENTO }).then(function () {
      A.client().storage.from("skins").remove([A.user().id + "/evento-" + EVENTO + ".png"]);
      formDlg.close();
      return load();
    }).catch(function (err) { error(errorKey(err)); }).then(function () { setBusy(false); });
  }

  /* ---- Lista de jugadores ---- */
  function openList() {
    if (!listDlg) {
      listDlg = dialog("reg.players.title");
      listDlg.append(el("p", "reg-empty"), el("ul", "reg-list"));
    }
    var msg = listDlg.querySelector(".reg-empty"), ul = listDlg.querySelector("ul");
    ul.textContent = "";
    msg.hidden = false;
    setKey(msg, "reg.loading");
    listDlg.showModal();
    rpc("evento_jugadores", { p_evento: EVENTO }).then(function (rows) {
      ul.textContent = "";
      if (rows.length) msg.hidden = true;
      else setKey(msg, "reg.empty");
      rows.forEach(function (r) {
        var li = el("li", r.es_mio ? "is-me" : ""), cv = el("canvas"), who = el("div", "reg-who"), soc = el("div", "reg-social");
        cv.width = cv.height = 8;
        cv.setAttribute("aria-hidden", "true");
        loadImage(r.skin_url).then(function (img) { head(cv, img); }).catch(function () {});
        who.append(el("strong", "", r.gamertag), el("span", "", "Discord: " + r.discord));
        [["youtube", "YouTube"], ["twitch", "Twitch"]].forEach(function (s) {
          if (!r[s[0]] || !/^https:\/\//.test(r[s[0]])) return;
          var a = el("a", "is-" + s[0]), i = el("img");
          a.href = r[s[0]]; a.target = "_blank"; a.rel = "noopener noreferrer";
          a.title = s[1]; a.setAttribute("aria-label", s[1] + " — " + r.gamertag);
          i.src = "../../assets/img/social/" + s[0] + ".svg"; i.alt = "";
          a.appendChild(i);
          soc.appendChild(a);
        });
        var tag = el("span", "reg-tag" + (r.suplente ? " is-sub" : ""));
        setKey(tag, r.suplente ? "reg.sub" : "reg.player");
        li.append(cv, who, soc, tag);
        ul.appendChild(li);
      });
    }).catch(function () { setKey(msg, "reg.err.load"); msg.hidden = false; });
  }

  document.querySelector("[data-reg-open]").addEventListener("click", openForm);
  document.querySelector("[data-reg-list]").addEventListener("click", openList);
})();
