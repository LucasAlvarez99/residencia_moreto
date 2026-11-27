(function () {
  "use strict";
  var doc = document;
  doc.documentElement.classList.add("js");
  window.dataLayer = window.dataLayer || [];
  function track(name, params) {
    var e = { event: name };
    for (var k in params) e[k] = params[k];
    window.dataLayer.push(e);
  }

  /* Mobile nav */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Abrir menú");
      }
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* Reveal on scroll */
  var items = doc.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  /* Email anti-scrape: assembled on the client */
  doc.querySelectorAll("[data-email]").forEach(function (el) {
    var addr = el.getAttribute("data-email").replace(" [at] ", "@");
    el.textContent = addr;
    el.setAttribute("href", "mailto:" + addr);
  });

  /* Click tracking (phone, WhatsApp, e-mail, CTAs) */
  doc.addEventListener("click", function (e) {
    var a = e.target.closest("[data-track]");
    if (!a) return;
    track(a.getAttribute("data-track"), { link_text: (a.textContent || "").trim().slice(0, 60), page_path: location.pathname });
  });

  /* Service preselect from ?servicio= */
  var params = new URLSearchParams(location.search);
  var preset = params.get("servicio");
  doc.querySelectorAll("select[name=servicio]").forEach(function (sel) {
    if (preset) {
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value === preset) { sel.selectedIndex = i; break; }
      }
    }
  });

  /* Lead form */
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
      var checks = [
        [nombre, nombre.value.trim().length >= 2],
        [tel, digits.length >= 8 && digits.length <= 15],
        [serv, !!serv.value]
      ];
      checks.forEach(function (c) {
        setErr(c[0], !c[1]);
        if (!c[1]) { ok = false; first = first || c[0]; }
      });
      var emailEl = form.elements.email;
      if (emailEl && emailEl.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
        setErr(emailEl, true); ok = false; first = first || emailEl;
      } else if (emailEl) { setErr(emailEl, false); }
      var consWrap = cons.closest(".consent");
      if (!cons.checked) {
        ok = false; first = first || cons;
        consWrap.querySelector(".err").style.display = "block";
      } else { consWrap.querySelector(".err").style.display = "none"; }
      if (first) first.focus();
      return ok;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.sitio_web && form.elements.sitio_web.value) return; // honeypot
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
          .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r; })
          .then(function () {
            track("generate_lead", { method: "form", service: data.servicio });
            try { sessionStorage.setItem("rm_lead", JSON.stringify({ via: "form" })); } catch (_) {}
            location.assign("/gracias/");
          })
          .catch(function () {
            btn.disabled = false; btn.textContent = label;
            if (status) status.textContent = "No pudimos enviar su consulta. Por favor llámenos al teléfono o escríbanos por WhatsApp.";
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

  /* Thank-you page */
  var wa = doc.getElementById("thanks-wa");
  if (wa) {
    var lead = null;
    try { lead = JSON.parse(sessionStorage.getItem("rm_lead") || "null"); } catch (_) {}
    var viaWa = doc.getElementById("thanks-wa-block"), viaForm = doc.getElementById("thanks-form-block");
    if (lead && lead.via === "wa" && lead.msg) {
      wa.setAttribute("href", "https://wa.me/" + WA + "?text=" + encodeURIComponent(lead.msg));
      viaWa.hidden = false; viaForm.hidden = true;
    } else if (lead && lead.via === "form") {
      viaWa.hidden = true; viaForm.hidden = false;
    } else {
      wa.setAttribute("href", "https://wa.me/" + WA + "?text=" + encodeURIComponent("Hola, quiero consultar por la Residencia Moreto."));
      viaWa.hidden = false; viaForm.hidden = true;
    }
  }
})();
