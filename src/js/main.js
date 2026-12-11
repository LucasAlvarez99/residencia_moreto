(function () {
  "use strict";
  var doc = document;
  var root = doc.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var vh = window.innerHeight || root.clientHeight;

  /* Lo que ya está en pantalla al cargar se muestra directo (sin parpadeo ni bloques en blanco).
     Se marca ANTES de activar la clase .js, en el mismo ciclo, así el navegador nunca lo pinta oculto. */
  var revealItems = [].slice.call(doc.querySelectorAll(".reveal, .frame"));
  revealItems.forEach(function (el) {
    var r = el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) el.classList.add("in", "no-anim");
  });
  root.classList.add("js");
  root.classList.remove("no-js");
  window.dataLayer = window.dataLayer || [];
  function track(name, params) {
    var e = { event: name };
    for (var k in params) e[k] = params[k];
    window.dataLayer.push(e);
  }

  /* ───── Menú móvil ───── */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("site-nav");
  function closeNav(focus) {
    if (!nav) return;
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menú");
    if (focus) toggle.focus();
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeNav(false); });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) closeNav(true);
    });
    // Tocar fuera del menú lo cierra (en el celular es lo esperable)
    doc.addEventListener("click", function (e) {
      if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) closeNav(false);
    });
    // Si se agranda la ventana (o se gira el celular) a modo escritorio, se cierra
    window.addEventListener("resize", function () {
      if (nav.classList.contains("open") && window.innerWidth > 1180) closeNav(false);
    });
  }

  /* ───── Header: se esconde al bajar, vuelve al subir ───── */
  var header = doc.querySelector(".site-header");
  if (header) {
    var bar = doc.querySelector(".action-bar");
    var lastY = window.scrollY, ticking = false;
    var update = function () {
      var y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 8);
      var menuOpen = nav && nav.classList.contains("open");
      var focusInside = header.contains(doc.activeElement);
      if (y < 120 || menuOpen || focusInside) header.classList.remove("is-hidden");
      else if (y > lastY + 6) header.classList.add("is-hidden");
      else if (y < lastY - 6) header.classList.remove("is-hidden");
      if (bar) {
        if (y < 200 || y < lastY - 6) bar.classList.remove("is-hidden");
        else if (y > lastY + 6) bar.classList.add("is-hidden");
      }
      lastY = y;
      ticking = false;
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    header.addEventListener("focusin", function () { header.classList.remove("is-hidden"); });
    update();
  }

  /* ───── Reveal ───── */
  // Se dispara apenas el bloque asoma (threshold 0): en el celular las tarjetas altas
  // ya no quedan en blanco esperando a estar casi enteras en pantalla.
  var pending = revealItems.filter(function (el) { return !el.classList.contains("in"); });
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -24px 0px", threshold: 0 });
    pending.forEach(function (el) { io.observe(el); });
  } else {
    pending.forEach(function (el) { el.classList.add("in"); });
  }

  /* ───── Contadores ───── */
  var nums = doc.querySelectorAll("[data-count]");
  function runCount(el) {
    var end = parseInt(el.getAttribute("data-count"), 10);
    if (isNaN(end) || reduce) return;
    var start = null, dur = 1200;
    var suffix = el.querySelector("small");
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var v = Math.round(end * (1 - Math.pow(1 - p, 3)));
      el.firstChild.nodeValue = String(v);
      if (p < 1) requestAnimationFrame(step); else el.firstChild.nodeValue = String(end);
    }
    el.firstChild.nodeValue = "0";
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window && nums.length) {
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { runCount(en.target); io2.unobserve(en.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function (n) { io2.observe(n); });
  }

  /* ───── Slider del hero ───── */
  var hero = doc.querySelector("[data-hero]");
  if (hero) {
    var heroSlides = [].slice.call(hero.querySelectorAll(".hero-slide"));
    var dots = [].slice.call(hero.querySelectorAll(".dot"));
    var pp = hero.querySelector(".pp");
    var idx = 0, timer = null, userPaused = reduce;
    var show = function (i) {
      idx = (i + heroSlides.length) % heroSlides.length;
      heroSlides.forEach(function (s, n) {
        var on = n === idx;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        var img = s.querySelector("img");
        if (on && img && img.loading === "lazy") img.loading = "eager";
      });
      dots.forEach(function (d, n) { d.setAttribute("aria-current", n === idx ? "true" : "false"); });
    };
    var stop = function () { if (timer) { clearInterval(timer); timer = null; } hero.classList.add("paused"); };
    var play = function () { stop(); if (!userPaused && heroSlides.length > 1) { timer = setInterval(function () { show(idx + 1); }, 6500); hero.classList.remove("paused"); } };
    dots.forEach(function (d, n) { d.addEventListener("click", function () { show(n); play(); }); });
    if (pp) {
      pp.setAttribute("aria-pressed", String(userPaused));
      pp.setAttribute("aria-label", userPaused ? "Reanudar cambio automático de fotos" : "Pausar cambio automático de fotos");
      pp.addEventListener("click", function () {
        userPaused = !userPaused;
        pp.setAttribute("aria-pressed", String(userPaused));
        pp.setAttribute("aria-label", userPaused ? "Reanudar cambio automático de fotos" : "Pausar cambio automático de fotos");
        play();
      });
    }
    if (window.matchMedia("(hover: hover)").matches) {
      hero.addEventListener("mouseenter", stop);
      hero.addEventListener("mouseleave", play);
    }
    hero.addEventListener("focusin", stop);
    hero.addEventListener("focusout", play);
    var heroVisible = true;
    doc.addEventListener("visibilitychange", function () { if (doc.hidden || !heroVisible) stop(); else play(); });
    // Sin pasar fotos cuando el carrusel no se ve: ahorra batería y datos en el celular
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible && !doc.hidden) play(); else stop();
      }).observe(hero);
    }
    show(0); play();
  }

  /* ───── Galería: foto grande + miniaturas + ampliar ───── */
  var gal = doc.querySelector("[data-gallery]");
  if (gal) {
    var galSlides = [].slice.call(gal.querySelectorAll(".slide"));
    var thumbs = [].slice.call(gal.querySelectorAll(".thumb"));
    var capEl = gal.querySelector(".stage-cap"), countEl = gal.querySelector(".stage-count");
    var cidx = 0, swiped = false;
    var showSlide = function (i) {
      cidx = (i + galSlides.length) % galSlides.length;
      galSlides.forEach(function (s, n) { s.classList.toggle("is-active", n === cidx); });
      thumbs.forEach(function (t, n) { t.setAttribute("aria-current", n === cidx ? "true" : "false"); });
      var active = galSlides[cidx];
      capEl.textContent = "";
      var t = doc.createElement("strong"); t.textContent = active.getAttribute("data-title");
      var x = doc.createElement("span"); x.textContent = active.getAttribute("data-text") || "";
      capEl.appendChild(t); capEl.appendChild(x);
      countEl.textContent = (cidx + 1) + " / " + galSlides.length;
      // La miniatura activa queda a la vista en el celular (la tira se desplaza sola)
      var th = thumbs[cidx];
      var strip = th && th.closest(".thumbs");
      if (strip && strip.scrollWidth > strip.clientWidth) {
        var li = th.parentNode;
        strip.scrollTo({ left: li.offsetLeft - (strip.clientWidth - li.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
      }
    };
    gal.querySelector(".st-prev").addEventListener("click", function () { showSlide(cidx - 1); });
    gal.querySelector(".st-next").addEventListener("click", function () { showSlide(cidx + 1); });
    thumbs.forEach(function (t, n) { t.addEventListener("click", function () { showSlide(n); }); });
    gal.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); showSlide(cidx + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); showSlide(cidx - 1); }
    });
    var stageMain = gal.querySelector(".stage-main"), x0 = null;
    stageMain.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stageMain.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 45) { showSlide(cidx + (dx < 0 ? 1 : -1)); swiped = true; setTimeout(function () { swiped = false; }, 350); }
    });

    var dlg = doc.getElementById("lightbox");
    var buttons = galSlides;
    if (dlg && typeof dlg.showModal === "function") {
      var lbImg = dlg.querySelector("img"), lbCap = dlg.querySelector(".lb-cap");
      var cur = 0, opener = null;
      var render = function (i) {
        cur = (i + buttons.length) % buttons.length;
        var b = buttons[cur];
        lbImg.src = b.getAttribute("data-full");
        lbImg.alt = b.getAttribute("data-alt") || "";
        lbCap.textContent = "";
        var t = doc.createElement("strong"); t.textContent = b.getAttribute("data-title");
        var s = doc.createElement("small"); s.textContent = (cur + 1) + " de " + buttons.length;
        lbCap.appendChild(t); lbCap.appendChild(s);
      };
      buttons.forEach(function (b, i) {
        b.addEventListener("click", function () { if (swiped) return; opener = b; render(i); dlg.showModal(); track("gallery_open", { photo: b.getAttribute("data-title") }); });
      });
      dlg.querySelector(".lb-prev").addEventListener("click", function () { render(cur - 1); });
      dlg.querySelector(".lb-next").addEventListener("click", function () { render(cur + 1); });
      dlg.querySelector(".lb-close").addEventListener("click", function () { dlg.close(); });
      dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.classList.contains("lb-inner") || e.target.classList.contains("lb-stage")) dlg.close(); });
      dlg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") render(cur + 1);
        if (e.key === "ArrowLeft") render(cur - 1);
      });
      dlg.addEventListener("close", function () { lbImg.removeAttribute("src"); showSlide(cur); if (opener) opener.focus(); });
    } else {
      buttons.forEach(function (b) { b.addEventListener("click", function () { if (!swiped) window.open(b.getAttribute("data-full"), "_blank", "noopener"); }); });
    }
  }

  /* ───── Email anti-robots ───── */
  doc.querySelectorAll("[data-email]").forEach(function (el) {
    var addr = el.getAttribute("data-email").replace(" [at] ", "@");
    el.textContent = addr;
    el.setAttribute("href", "mailto:" + addr);
  });

  /* ───── Clics medibles ───── */
  doc.addEventListener("click", function (e) {
    var a = e.target.closest("[data-track]");
    if (!a) return;
    track(a.getAttribute("data-track"), { link_text: (a.textContent || "").trim().slice(0, 60), page_path: location.pathname });
  });

  /* ───── Preselección de servicio ───── */
  var params = new URLSearchParams(location.search);
  var preset = params.get("servicio");
  doc.querySelectorAll("select[name=servicio]").forEach(function (sel) {
    if (preset) for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === preset) { sel.selectedIndex = i; break; }
  });

  /* ───── Formularios ───── */
  var WA = (doc.body.getAttribute("data-wa") || "").trim();
  doc.querySelectorAll("form.lead-form").forEach(function (form) {
    var status = form.querySelector(".form-status");
    var mode = form.getAttribute("data-mode");
    var endpoint = form.getAttribute("data-endpoint");
    function setErr(field, bad) {
      var wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.toggle("invalid", bad);
      field.setAttribute("aria-invalid", bad ? "true" : "false");
    }
    function valid() {
      var ok = true, first = null;
      var nombre = form.elements.nombre, tel = form.elements.telefono, serv = form.elements.servicio, cons = form.elements.consentimiento;
      var digits = (tel.value || "").replace(/\D/g, "");
      [[nombre, nombre.value.trim().length >= 2], [tel, digits.length >= 8 && digits.length <= 15], [serv, !!serv.value]].forEach(function (c) {
        setErr(c[0], !c[1]);
        if (!c[1]) { ok = false; first = first || c[0]; }
      });
      var emailEl = form.elements.email;
      if (emailEl) {
        var bad = emailEl.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim());
        setErr(emailEl, !!bad);
        if (bad) { ok = false; first = first || emailEl; }
      }
      var err = cons.closest(".consent").querySelector(".err");
      if (!cons.checked) { ok = false; first = first || cons; err.style.display = "block"; } else { err.style.display = "none"; }
      if (first) first.focus();
      return ok;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.sitio_web && form.elements.sitio_web.value) return;
      if (!valid()) { if (status) status.textContent = "Revise los campos marcados para poder enviar su consulta."; return; }
      var data = {
        nombre: form.elements.nombre.value.trim(),
        telefono: form.elements.telefono.value.trim(),
        email: form.elements.email ? form.elements.email.value.trim() : "",
        servicio: form.elements.servicio.value,
        mensaje: form.elements.mensaje ? form.elements.mensaje.value.trim() : "",
        pagina: location.pathname
      };
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = "Enviando…";
      if (status) status.textContent = "";
      var servLabel = form.elements.servicio.options[form.elements.servicio.selectedIndex].text;
      if (mode === "endpoint" && endpoint) {
        var body = new FormData();
        Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
        var ts = form.querySelector("[name=cf-turnstile-response]");
        if (ts) body.append("cf-turnstile-response", ts.value);
        fetch(endpoint, { method: "POST", body: body, headers: { Accept: "application/json" } })
          .then(function (r) { if (!r.ok) throw new Error("http " + r.status); })
          .then(function () {
            track("generate_lead", { method: "form", service: data.servicio });
            try { sessionStorage.setItem("rm_lead", JSON.stringify({ via: "form" })); } catch (_) {}
            location.assign("/gracias/");
          })
          .catch(function () {
            btn.disabled = false; btn.textContent = label;
            if (status) status.textContent = "No pudimos enviar su consulta. Por favor llámenos por teléfono o escríbanos por WhatsApp.";
          });
      } else {
        var msg = "Hola, soy " + data.nombre + ". Quiero consultar por " + servLabel.toLowerCase() + " en Residencia Moreto. Mi teléfono es " + data.telefono + "." + (data.mensaje ? " " + data.mensaje : "");
        try { sessionStorage.setItem("rm_lead", JSON.stringify({ via: "wa", msg: msg })); } catch (_) {}
        track("generate_lead", { method: "form_whatsapp", service: data.servicio });
        location.assign("/gracias/");
      }
    });
    form.querySelectorAll("input,select,textarea").forEach(function (el) {
      el.addEventListener("input", function () { if (el.closest(".field.invalid")) setErr(el, false); });
    });
  });

  /* ───── Página de gracias ───── */
  var wa = doc.getElementById("thanks-wa");
  if (wa) {
    var lead = null;
    try { lead = JSON.parse(sessionStorage.getItem("rm_lead") || "null"); } catch (_) {}
    var viaWa = doc.getElementById("thanks-wa-block"), viaForm = doc.getElementById("thanks-form-block");
    if (lead && lead.via === "form") { viaWa.hidden = true; viaForm.hidden = false; }
    else {
      var text = lead && lead.msg ? lead.msg : "Hola, quiero consultar por la Residencia Moreto.";
      wa.setAttribute("href", "https://wa.me/" + WA + "?text=" + encodeURIComponent(text));
      viaWa.hidden = false; viaForm.hidden = true;
    }
  }
})();
