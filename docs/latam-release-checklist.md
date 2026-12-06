# NCNS Digital · publicación de la página en español

## Cambios

La página reúne seis bloques: inicio, problemas, soluciones, proceso, control humano y contacto. Sustituye el catálogo general, Experience Lab y el constructor de briefs. Conserva los archivos originales del logotipo, tipografías y paisaje. El lema inglés «AI & Digital Agency» está incrustado en el archivo original del logotipo. Si se decide retirarlo también de la marca gráfica, se necesita un nuevo original aprobado.

El sitio se dirige a empresas de Latinoamérica y presenta pilotos desde USD 500. La antigua URL `/solutions/` tiene un redirect permanente a las soluciones de la página principal y se retira del sitemap. Las rutas de privacidad y términos conservan sus URL.

## Verificación local

Desde la raíz del repositorio, con Python 3.12, Node.js y Playwright con Chromium:

```sh
node --check latam-ai.js
python3 scripts/build_pages.py
python3 tests/latam_onepage_browser.py
```

Usa un checkout limpio para la compilación o mueve fuera del repositorio cualquier `dist/` previo. El script protege los artefactos existentes y exige un directorio de salida nuevo. La revisión usa el contenido compilado en `dist/`. Las capturas y el informe se guardan en el directorio indicado por `NCNS_QA_OUTPUT`, o en `docs/qa/latam-onepage/` por defecto.

## Canales y entrega

- WhatsApp usa el número confirmado por el propietario en `contact-config.json` y abre el mensaje indicado en la página. El canal actual es una cuenta de WhatsApp personal. Para cambiarlo, actualiza `whatsappUrl` en formato `https://wa.me/<número internacional sin +>`.
- El footer muestra el perfil público del fundador configurado en `founderLinkedInUrl` cuando `founderLinkedInApproved` está en `true`.
- El endpoint Formspree existente sigue en `formEndpoint`. La configuración activa reutiliza el mismo endpoint previamente verificado. Si se cambia de endpoint, comprueba la recepción antes de habilitarlo en producción. El sitio también ofrece email y WhatsApp.
- Para probar la entrega, el propietario puede usar una copia privada o una vista previa de acceso restringido. En esa copia, activa ambos indicadores temporalmente para permitir el envío, autoriza el dominio de prueba en Formspree si corresponde y envía una solicitud sintética con un identificador único. Confirma que el mensaje aparece en el panel de Formspree y en el buzón de Gmail previsto. Comprueba los seis campos (incluido el sitio web en la prueba) y que se puede responder al contacto indicado. Solo después conserva ambos indicadores en `true` para la versión pública. Si el endpoint actual ya no está bajo control de NCNS, se necesita un endpoint público de Formspree que reenvíe al buzón autorizado. Ninguna clave privada se incluye en la página.

## Publicación en Cloudflare Pages

1. Conserva la versión de producción anterior como punto de rollback y verifica el identificador de ese deployment. Guarda también la copia Git previa al cambio.
2. Revisa un PR en el proyecto existente `ncns-digital-site`. Usa el directorio raíz del repositorio, `python3 scripts/build_pages.py` y la salida `dist`. La vista previa de la rama permite comprobar el artefacto de Cloudflare, incluida la redirección de `/solutions/`.
3. Tras revisar los enlaces y la disponibilidad del formulario, fusiona en la rama de producción `main`. Si se publica con el formulario deshabilitado, la página orientará al visitante a los canales directos.
4. Verifica en el dominio existente `https://ncns.digital` la portada, `/solutions/`, `/privacy.html`, el sitemap y el certificado. Conserva la configuración actual del dominio y el HTTPS.
5. Si algo falla, restaura desde Cloudflare Pages el último deployment de producción sano y revierte el cambio en Git antes de desplegar de nuevo.
