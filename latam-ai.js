(() => {
"use strict";
const $ = id => document.getElementById(id);
const form = $("contactForm"), status = $("formStatus"), button = $("submitContact");
$("year").textContent = String(new Date().getFullYear());
const menu = $("menu"), toggle = document.querySelector(".menu-button");
toggle.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  menu.classList.toggle("open", open);
});
menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
  menu.classList.remove("open"); toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-label","Abrir menú");
}));
document.addEventListener("keydown", e => {
  if(e.key === "Escape" && menu.classList.contains("open")) {
    menu.classList.remove("open"); toggle.setAttribute("aria-expanded","false");toggle.focus();
  }
});
const endpointPattern = /^https:\/\/formspree\.io\/f\/[A-Za-z0-9_-]{5,80}$/;
const state = { endpoint:null, sending:false, done:false };
function say(message, type) {status.textContent=message;if(type)status.dataset.state=type;else delete status.dataset.state;}
function isEmail(s){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)}
function isPhone(s){return /^\+?[\d\s()\-]{8,25}$/.test(s)}
function validateContact(s){return isEmail(s)||isPhone(s)}
function whatsapp(config){
  try{
    if(config.whatsappApproved !== true || typeof config.whatsappUrl !== "string")return;
    const u = new URL(config.whatsappUrl);
    if(u.protocol!=="https:"||u.hostname!=="wa.me"||!/\/\d{7,15}\/?$/.test(u.pathname))return;
    u.searchParams.set("text","Hola, quiero conocer cómo NCNS Digital podría automatizar un proceso de mi empresa.");
    document.querySelectorAll(".whatsapp-link").forEach(a=>{a.href=u.toString();a.hidden=false;});
  }catch{}
}
fetch("./contact-config.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Config unavailable");return r.json()}).then(c=>{
  whatsapp(c);
  const linkedIn = $("founderLinkedIn");
  if(typeof c.founderLinkedInUrl==="string"&&c.founderLinkedInApproved===true){
    try {const u=new URL(c.founderLinkedInUrl);if(u.protocol==="https:"&&["www.linkedin.com","linkedin.com"].includes(u.hostname)&&u.pathname.length>3){linkedIn.href=u.href;linkedIn.hidden=false;}}catch{}
  }
  if(c.formProvider==="formspree"&&c.formEnabled===true&&c.formDeliveryVerified===true&&endpointPattern.test(c.formEndpoint||"")){
    state.endpoint=c.formEndpoint;button.disabled=false;say("El formulario está disponible. Se enviará mediante un proveedor externo.");
  }else{
    say("El formulario no está habilitado hasta verificar su configuración y entrega. Escríbenos por email o WhatsApp.","error");
  }
}).catch(()=>say("No se pudo verificar la configuración del formulario. Contacta por email.","error"));
form.addEventListener("submit",async e=>{
  e.preventDefault();
  if(state.sending||state.done)return;
  if(!state.endpoint){say("El envío no está conectado. Contacta por email.","error");return}
  if(!form.reportValidity())return;
  const data=new FormData(form);
  const name=String(data.get("name")||"").trim(), company=String(data.get("company")||"").trim(),
  country=String(data.get("country")||"").trim(), process=String(data.get("process")||"").trim(),
  contact=String(data.get("contact")||"").trim(), website=String(data.get("website")||"").trim();
  if(data.get("_gotcha")){say("No se pudo procesar la solicitud.","error");return}
  if(name.length<2||company.length<2||country.length<2||process.length<12||!validateContact(contact)){
    say("Comprueba los campos y escribe un WhatsApp o email válido.","error");return;
  }
  if(website && !/^https?:\/\//i.test(website)){say("El sitio web debe comenzar con https://","error");return}
  const payload = new FormData();
  [["name",name],["company",company],["country",country],["website",website],["process",process],["contact",contact],["_subject","NCNS Digital — solicitud de diagnóstico"]].forEach(([k,v])=>payload.set(k,v));
  state.sending=true;button.disabled=true;button.textContent="Enviando…";say("Enviando la solicitud…");
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
    const response=await fetch(state.endpoint,{method:"POST",body:payload,headers:{Accept:"application/json"},signal:controller.signal,credentials:"omit"});
    if(!response.ok)throw Error(response.status===429?"Límite temporal de envíos":"El servicio no confirmó la recepción");
    state.done=true;
    button.textContent="Solicitud recibida por el servicio ✓";
    say("El proveedor aceptó la solicitud. Esto no confirma todavía la entrega al buzón; puedes escribirnos directamente si lo prefieres.","success");
  }catch(error){
    say(error.name==="AbortError"?"El envío tardó demasiado. Confirma si llegó antes de volver a intentarlo.":"No se pudo confirmar el envío. Tus datos siguen aquí; prueba de nuevo o usa el email.","error");
  }finally{clearTimeout(timer);state.sending=false;if(!state.done){button.disabled=false;button.textContent="Solicitar diagnóstico →";}}
});
})();