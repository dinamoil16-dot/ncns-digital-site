(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(min-width: 801px) and (pointer: fine)');
  const hero = document.querySelector('.hero');
  const nav = $('primaryNavigation');
  const menu = $('menuToggle');
  let userPaused = false;
  const canMove = () => !motion.matches && !document.hidden && !userPaused;
  const setMenu = (open, restore = false) => {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Cerrar navegación' : 'Abrir navegación');
    if (restore) menu.focus();
  };
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') setMenu(false, true);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-nav')) setMenu(false);
  });
  matchMedia('(max-width: 800px)').addEventListener('change', () => setMenu(false));
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      if (target.matches('details')) target.open = true;
      setMenu(false);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
    });
  });

  document.querySelectorAll('[data-service]').forEach(link => link.addEventListener('click', () => {
    $('projectType').value = link.dataset.service;
    $('briefForm').dispatchEvent(new Event('input', {bubbles:true}));
  }));
  const openHash = () => {
    let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (target?.matches('details')) target.open = true;
  };
  addEventListener('hashchange', openHash); openHash();

  // One frame per pointer update; only scenery moves, never the original lettering.
  let depthFrame = 0;
  const resetDepth = () => {
    cancelAnimationFrame(depthFrame);
    ['--scene-x', '--scene-y', '--foreground-x', '--foreground-y'].forEach(name => hero.style.removeProperty(name));
  };
  hero.addEventListener('pointermove', event => {
    if (!canMove() || !pointer.matches) return;
    cancelAnimationFrame(depthFrame);
    depthFrame = requestAnimationFrame(() => {
      if (!canMove()) return;
      const rect = hero.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      hero.style.setProperty('--scene-x', `${x * -5}px`);
      hero.style.setProperty('--scene-y', `${y * -3}px`);
      hero.style.setProperty('--foreground-x', `${x * 3}px`);
      hero.style.setProperty('--foreground-y', `${y * 2}px`);
    });
  });
  hero.addEventListener('pointerleave', resetDepth);
  const cards = [...document.querySelectorAll('.service-card')];
  const cardFrames = new Map();
  const resetCard = card => {
    cancelAnimationFrame(cardFrames.get(card));
    ['--tilt-x', '--tilt-y', '--pointer-x', '--pointer-y'].forEach(name => card.style.removeProperty(name));
  };
  cards.forEach(card => {
    card.addEventListener('pointermove', event => {
      if (!canMove() || !pointer.matches) return;
      cancelAnimationFrame(cardFrames.get(card));
      cardFrames.set(card, requestAnimationFrame(() => {
        if (!canMove()) return;
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left, y = event.clientY - rect.top;
        card.style.setProperty('--pointer-x', `${x}px`);
        card.style.setProperty('--pointer-y', `${y}px`);
        card.style.setProperty('--tilt-x', `${-(y / rect.height - .5) * 2}deg`);
        card.style.setProperty('--tilt-y', `${(x / rect.width - .5) * 2}deg`);
      }));
    });
    card.addEventListener('pointerleave', () => resetCard(card));
  });

  const reveals = [...document.querySelectorAll('.reveal')];
  document.querySelectorAll('.service-grid, .capability-grid, .about-principles').forEach(group => {
    [...group.children].forEach((child, index) => child.style.setProperty('--reveal-delay', `${index * 85}ms`));
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    }), {threshold: .08});
    reveals.forEach(element => observer.observe(element));
  } else reveals.forEach(element => element.classList.add('visible'));

  let scrollFrame = 0;
  const navLinks = [...nav.querySelectorAll('a:not(.nav-contact)')];
  const updateScroll = () => {
    scrollFrame = 0;
    const extent = document.documentElement.scrollHeight - innerHeight;
    $('scrollProgress').style.transform = `scaleX(${extent > 0 ? Math.min(1, scrollY / extent) : 0})`;
    let current = '#home';
    navLinks.forEach(link => {
      if (document.querySelector(link.hash).getBoundingClientRect().top <= innerHeight * .35) current = link.hash;
    });
    navLinks.forEach(link => {
      if (link.hash === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const queueScroll = () => {
    if (!document.hidden && !scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  addEventListener('scroll', queueScroll, {passive: true});
  addEventListener('resize', queueScroll);
  const syncMotion = () => {
    document.documentElement.classList.toggle('motion-paused', document.hidden || userPaused);
    const control = $('motionToggle');
    control.hidden = false; control.disabled = motion.matches;
    control.textContent = motion.matches ? 'Movimiento reducido' : userPaused ? 'Reanudar animaciones' : 'Pausar animaciones';
    control.setAttribute('aria-pressed', String(userPaused || motion.matches));
    resetDepth();
    cards.forEach(resetCard);
    if (motion.matches) reveals.forEach(element => element.classList.add('visible'));
    if (document.hidden) { cancelAnimationFrame(scrollFrame); scrollFrame = 0; }
    else queueScroll();
  };
  $('motionToggle').addEventListener('click', () => { userPaused = !userPaused; syncMotion(); });
  motion.addEventListener('change', syncMotion);
  pointer.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);

  // Accessible native-button tabs: arrows, Home and End follow the selected step.
  const phaseTabs = [...document.querySelectorAll('[data-phase]')];
  const setPhase = (index, focus = false) => {
    phaseTabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      $(`phase-${i}`).hidden = i !== index;
    });
    if (focus) phaseTabs[index].focus();
  };
  phaseTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setPhase(index));
    tab.addEventListener('keydown', event => {
      const next = {ArrowRight: (index + 1) % 4, ArrowLeft: (index + 3) % 4, Home: 0, End: 3}[event.key];
      if (next !== undefined) { event.preventDefault(); setPhase(next, true); }
    });
  });
  setPhase(0);

  $("footerYear").textContent = String(new Date().getFullYear());
  const submit = $("submitContact"), form = $("contactForm"), status = $("formStatus");
  const formState={endpoint:"",sending:false,done:false};
  const validEndpoint=/^https:\/\/formspree\.io\/f\/[A-Za-z0-9_-]{5,80}$/;
  const validEmail=s=>/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(s);
  const validPhone=s=>/^\\+?[\\d\\s()\\-]{8,25}$/.test(s);
  const sendStatus=(message,kind="")=>{status.textContent=message;if(kind)status.dataset.state=kind;else delete status.dataset.state};
  fetch("./contact-config.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Config unavailable");return r.json()}).then(c=>{
    try{
      if(c.whatsappApproved===true&&typeof c.whatsappUrl==="string"){
        const url=new URL(c.whatsappUrl);
        if(url.protocol==="https:"&&url.hostname==="wa.me"&&/^\/\\d{7,15}\/?$/.test(url.pathname)){
          url.searchParams.set("text","Hola, quiero conocer cómo NCNS Digital podría automatizar un proceso de mi empresa.");
          document.querySelectorAll(".whatsapp-link").forEach(a=>{a.href=url.href;a.hidden=false});
        }
      }
      if(c.founderLinkedInApproved===true&&typeof c.founderLinkedInUrl==="string"){
        const u=new URL(c.founderLinkedInUrl);
        if(u.protocol==="https:"&&["www.linkedin.com","linkedin.com"].includes(u.hostname)&&u.pathname.length>3){
          $("founderLinkedIn").href=u.href;$("founderLinkedIn").hidden=false;
        }
      }
    }catch(err){console.warn("Contact link unavailable");}
    if(c.formProvider==="formspree"&&c.formEnabled===true&&c.formDeliveryVerified===true&&validEndpoint.test(c.formEndpoint||"")){
      formState.endpoint=c.formEndpoint;submit.disabled=false;sendStatus("Formulario disponible. El envío utiliza un proveedor externo.");
    }else sendStatus("El formulario no está habilitado hasta verificar la entrega. Escríbenos por email o WhatsApp.","error");
  }).catch(()=>sendStatus("No se pudo verificar el formulario. Escríbenos por email.","error"));
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(formState.sending||formState.done)return;
    if(!formState.endpoint){sendStatus("Formulario no conectado. Escríbenos por email.","error");return}
    if(!form.reportValidity())return;
    const data=new FormData(form),name=String(data.get("name")||"").trim(),company=String(data.get("company")||"").trim(),
    country=String(data.get("country")||"").trim(),website=String(data.get("website")||"").trim(),
    process=String(data.get("process")||"").trim(),contact=String(data.get("contact")||"").trim();
    if(data.get("_gotcha")){sendStatus("No se pudo procesar la solicitud.","error");return}
    if(name.length<2||company.length<2||country.length<2||process.length<12||!(validEmail(contact)||validPhone(contact))){
      sendStatus("Comprueba los campos y escribe un WhatsApp o email válido.","error");return;
    }
    if(website&&!/^https?:\/\//i.test(website)){sendStatus("El sitio web debe comenzar con https://","error");return}
    const payload=new FormData();
    [["name",name],["company",company],["country",country],["website",website],["process",process],["contact",contact],["_subject","NCNS Digital — solicitud de diagnóstico"]].forEach(([k,v])=>payload.set(k,v));
    formState.sending=true;submit.disabled=true;submit.textContent="ENVIANDO…";sendStatus("Enviando la solicitud…");
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
    try{
      const response=await fetch(formState.endpoint,{method:"POST",body:payload,headers:{Accept:"application/json"},credentials:"omit",signal:controller.signal});
      if(!response.ok)throw Error("Not accepted");
      formState.done=true;submit.textContent="SOLICITUD ACEPTADA ✓";sendStatus("El proveedor aceptó la solicitud. Esto no confirma todavía la entrega al buzón.","success");
    }catch(err){sendStatus(err.name==="AbortError"?"El envío tardó demasiado. Comprueba si llegó antes de reintentarlo.":"No se pudo confirmar el envío. Tus datos siguen aquí; intenta de nuevo o usa el email.","error")}
    finally{clearTimeout(timeout);formState.sending=false;if(!formState.done){submit.disabled=false;submit.textContent="SOLICITAR DIAGNÓSTICO →"}}
  });
  document.documentElement.classList.add("js");
  syncMotion();
})();
