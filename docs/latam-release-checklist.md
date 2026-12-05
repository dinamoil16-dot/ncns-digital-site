# NCNS Digital — LATAM AI one-page redesign

## Resumen de cambios
Se reconstruye solo la página principal del sitio estático existente. Se conservan el logotipo original, los archivos de fuentes Manrope/Michroma, imágenes del hero, la configuración de contacto y el dominio canónico.

### Secciones añadidas (6)
1. Hero: agentes de IA / diagnóstico / WhatsApp (cuando esté aprobado).
2. Problemas: trabajo manual repetitivo.
3. Soluciones: atención y ventas, agentes de voz, automatización.
4. Proceso: diagnóstico, piloto, integración, operación; pilotos desde USD 500.
5. Control humano y límites.
6. Contacto con 6 campos.

### Retirado de la página principal
El catálogo general de servicios, webs, branding, SEO, social media, lead generation, Experience Lab, promesas de resultados no comprobadas y llamados a comprar una web.

## Archivos modificados
- `index.html`: nueva estructura, textos ES, SEO y footer.
- `latam-ai.css`: diseño adaptativo manteniendo el concepto visual existente.
- `latam-ai.js`: menú accesible, enlaces aprobados y formulario.
- `scripts/prepare_site.py`, `scripts/build_pages.py`: nueva lista de archivos de distribución.
- `privacy.html`: aclaración de los campos y experiencia de contacto.
- `.github/workflows/agency-site-qa.yml`, `tests/latam_onepage_browser.py`: validaciones y capturas.

## Pruebas
- JS: validación de sintaxis.
- HTML: 6 secciones, un H1 y todos los enlaces internos con objetivo válido.
- Chromium: pantallas a 1440, 768, 390 y 360 px; menús, overflow, consola.
- Formspree: una respuesta *simulada* aceptada, nunca se afirma entrega real al correo.
- La comprobación de producción se ejecuta con `python scripts/build_pages.py`. El resultado `dist/` se puede publicar en Cloudflare Pages una vez aprobado.

Las capturas se guardan como artifact **ncns-latam-onepage-screenshots** en la ejecución de GitHub Actions de este PR.

## Antes de publicar (bloqueantes)
1. Confirmar que el número que ya figura en `contact-config.json` pertenece al WhatsApp Business vigente de NCNS.
2. Aportar enlace público del LinkedIn del fundador; hasta entonces no se muestra.
3. Verificar un envío REAL de formulario y recepción en la bandeja (incluida carpeta de spam): el test automatizado solo simula la aceptación del proveedor.
4. Revisar los textos ES, privacidad y diseño con la persona propietaria.
5. Confirmar con revisión manual los screenshots y el comportamiento en móvil real.

## Publicación (no ejecutada)
- Mantener `main` como versión de respaldo.
- Revisar este PR y todos sus controles CI. Si todo es correcto, hacer merge por decisión del propietario.
- Cloudflare Pages existente: build command `python3 scripts/build_pages.py`, output `dist`, root del repo.
- Desplegar primero en preview; comprobar hero, navegación, formulario y enlaces.
- Solo después activar la versión de producción del dominio `ncns.digital` con HTTPS. Confirmar que el dominio sigue apuntando al deployment existente.
- Si falla la revisión, revertir el commit de merge o redeploy de la última versión sana.

No se han inventado casos de éxito, métricas, sedes, certificaciones ni clientes.