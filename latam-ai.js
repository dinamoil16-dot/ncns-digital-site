(() => {
  "use strict";

  const nav = document.getElementById("primaryNavigation");
  const menu = document.getElementById("menuToggle");
  const mobile = matchMedia("(max-width: 800px)");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Cerrar navegación" : "Abrir navegación");
  };

  menu.hidden = false;
  document.documentElement.classList.add("js");
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  mobile.addEventListener("change", () => setMenu(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-nav")) setMenu(false);
  });
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      setMenu(false);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  });

  // Retain the original shallow scenery movement on fine pointers only.
  const hero = document.querySelector(".hero");
  const motion = matchMedia("(min-width: 801px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let frame = 0;
  const stopMotion = () => {
    cancelAnimationFrame(frame);
    hero.style.removeProperty("--scene-x");
    hero.style.removeProperty("--scene-y");
  };
  hero.addEventListener("pointermove", (event) => {
    if (!motion.matches || document.hidden) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const bounds = hero.getBoundingClientRect();
      hero.style.setProperty("--scene-x", `${(0.5 - (event.clientX - bounds.left) / bounds.width) * 5}px`);
      hero.style.setProperty("--scene-y", `${(0.5 - (event.clientY - bounds.top) / bounds.height) * 3}px`);
    });
  });
  hero.addEventListener("pointerleave", stopMotion);
  motion.addEventListener("change", stopMotion);
  document.addEventListener("visibilitychange", stopMotion);

  document.getElementById("footerYear").textContent = new Date().getFullYear();

  const form = document.getElementById("contactForm");
  const fields = document.getElementById("contactFields");
  const contact = document.getElementById("contactMethod");
  const website = document.getElementById("website");
  const submit = document.getElementById("submitContact");
  const status = document.getElementById("formStatus");
  const sendLabel = submit.textContent;
  let endpoint;
  let sending = false;

  function setStatus(message, state = "") {
    status.textContent = message;
    status.dataset.state = state;
  }

  function approvedLink(value, hosts, path) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && hosts.includes(url.hostname) &&
          !url.port && !url.username && !url.password && path.test(url.pathname)) {
        return url;
      }
    } catch {
      return undefined;
    }
  }

  async function loadContacts() {
    try {
      const response = await fetch("./contact-config.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Missing contact configuration");
      const config = await response.json();

      const whatsapp = config.whatsappApproved === true &&
        approvedLink(config.whatsappUrl, ["wa.me"], /^\/[1-9]\d{6,14}\/?$/);
      if (whatsapp) {
        whatsapp.search = "";
        whatsapp.hash = "";
        whatsapp.searchParams.set("text", "Hola, quiero conocer cómo NCNS Digital podría automatizar un proceso de mi empresa.");
        document.querySelectorAll(".whatsapp-link").forEach((link) => {
          link.href = whatsapp.href;
          link.hidden = false;
        });
      }

      const linkedin = config.founderLinkedInApproved === true &&
        approvedLink(config.founderLinkedInUrl, ["www.linkedin.com", "linkedin.com"], /^\/in\/[^/]+\/?$/);
      if (linkedin) {
        const link = document.getElementById("founderLinkedIn");
        link.href = linkedin.href;
        link.hidden = false;
      }

      if (config.formProvider === "formspree" && config.formEnabled === true &&
          config.formDeliveryVerified === true &&
          /^https:\/\/formspree\.io\/f\/[A-Za-z0-9_-]{5,80}$/.test(config.formEndpoint)) {
        endpoint = config.formEndpoint;
        fields.disabled = false;
        setStatus("Tu solicitud se enviará a través de Formspree.");
      } else {
        setStatus("El formulario no está disponible en este momento. Escríbenos por email o WhatsApp.", "error");
      }
    } catch {
      setStatus("El formulario no está disponible en este momento. Escríbenos por email.", "error");
    }
  }

  form.addEventListener("input", (event) => event.target.setCustomValidity(""));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!endpoint || sending || submit.disabled) return;

    for (const field of fields.querySelectorAll("[required]")) {
      if (!field.value.trim()) field.setCustomValidity("Completa este campo.");
    }
    const reply = contact.value.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reply);
    const isPhone = /^\+[1-9][\d ()-]+$/.test(reply) &&
      /^\d{7,15}$/.test(reply.replace(/\D/g, ""));
    if (reply && !isEmail && !isPhone) {
      contact.setCustomValidity("Escribe un email válido o un número con código de país que empiece por +.");
    }
    if (website.value && !/^https?:\/\//i.test(website.value)) {
      website.setCustomValidity("Escribe una dirección que empiece por http:// o https://.");
    }
    if (!form.reportValidity()) return;

    const payload = new FormData(form);
    for (const [name, value] of payload) payload.set(name, value.trim());
    if (!payload.get("website")) payload.delete("website");
    if (isEmail) payload.set("email", reply);
    payload.set("_subject", "NCNS Digital — solicitud de diagnóstico");

    sending = true;
    submit.disabled = true;
    submit.textContent = "Enviando…";
    setStatus("Enviando la solicitud…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: payload,
        headers: { Accept: "application/json" },
        credentials: "omit",
        redirect: "error",
        signal: controller.signal
      });
      if (response.status === 429) {
        setStatus("El proveedor recibió demasiadas solicitudes. Espera un momento o escríbenos directamente.", "error");
        return;
      }
      if (!response.ok || (await response.json()).ok !== true) throw new Error("Submission not confirmed");
      submit.textContent = "Solicitud aceptada";
      setStatus("Formspree aceptó tu solicitud. Si necesitas dar seguimiento, puedes escribirnos directamente.", "success");
    } catch (error) {
      setStatus(error.name === "AbortError"
        ? "El envío tardó demasiado. Escríbenos directamente antes de reintentar."
        : "No pudimos confirmar el envío. Tus datos siguen aquí. Intenta de nuevo o escríbenos directamente.", "error");
    } finally {
      clearTimeout(timeout);
      sending = false;
      if (status.dataset.state !== "success") {
        submit.disabled = false;
        submit.textContent = sendLabel;
      }
    }
  });

  loadContacts();
})();
