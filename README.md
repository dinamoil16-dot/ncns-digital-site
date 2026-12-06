# NCNS Digital

Sitio estático en español sobre agentes de IA y automatización para empresas de Latinoamérica. El dominio de producción es `https://ncns.digital`.

## Desarrollo y QA

Desde la raíz del repositorio:

```sh
node --check latam-ai.js
python3 scripts/build_pages.py
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

El comando de compilación exige que `dist/` no exista. Si necesitas recompilar, conserva o retira primero el artefacto anterior. El servidor local básico no aplica las reglas de Cloudflare de `_redirects` y `_headers`.

Con Playwright y Chromium instalados, ejecuta `python3 tests/latam_onepage_browser.py`. La prueba utiliza `dist/`, captura las cinco resoluciones probadas y simula las respuestas del proveedor del formulario. Puedes usar `NCNS_QA_OUTPUT` para guardar las capturas fuera del checkout.

## Entrega

Cloudflare Pages usa el proyecto existente `ncns-digital-site` y publica `dist/` desde la rama `main`. Consulta [la guía de publicación](docs/latam-release-checklist.md) para la recepción del formulario, la configuración de los canales y el rollback.
