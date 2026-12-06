"""Browser checks for the NCNS Spanish AI/automation one-page redesign."""
from __future__ import annotations
import contextlib
import functools
import http.server
import json
import pathlib
import socketserver
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "qa" / "latam-onepage"
OUT.mkdir(parents=True, exist_ok=True)

class ReusableServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
with ReusableServer(("127.0.0.1", 0), handler) as server:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_address[1]}/"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        report = {"screenshots": [], "errors": [], "checks": []}
        for width in (1440, 768, 390, 360):
            page = browser.new_page(viewport={"width": width, "height": 900}, device_scale_factor=1)
            console_errors = []
            page.on("pageerror", lambda error: console_errors.append(str(error)))
            response = page.goto(base, wait_until="networkidle", timeout=30000)
            assert response.status == 200, (width, response.status)
            assert page.title() == "Agentes de IA y Automatización para Empresas | NCNS Digital"
            assert page.locator("h1").count() == 1
            assert page.locator("main section").count() == 6
            assert page.locator("#contactForm input[name=name]").count() == 1
            assert page.locator("#submitContact").count() == 1
            assert page.locator("img[src*='ncns-original-logo.webp']").count() >= 1
            assert page.locator(".hero-scene img").count() == 1
            assert page.locator("body").evaluate("(el) => el.scrollWidth <= window.innerWidth + 1"), f"horizontal overflow at {width}"
            assert not console_errors, console_errors
            if width <= 800:
                menu = page.locator("#menuToggle")
                assert menu.is_visible()
                menu.click()
                assert page.locator("#primaryNavigation").evaluate("(el) => el.classList.contains('open')")
                page.locator("#primaryNavigation a[href='#services']").click()
                assert page.locator("#primaryNavigation").evaluate("(el) => !el.classList.contains('open')")
            else:
                assert page.locator("#primaryNavigation a").count() == 4
            screenshot = OUT / f"desktop-{width}.png" if width > 800 else OUT / f"responsive-{width}.png"
            page.screenshot(path=str(screenshot), full_page=True)
            report["screenshots"].append(str(screenshot.relative_to(ROOT)))
            report["checks"].append({"width": width, "render": "PASS", "navigation": "PASS", "console": "PASS", "overflow": "PASS"})
            page.close()

        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.goto(base, wait_until="networkidle")
        page.locator("#name").fill("Prueba NCNS")
        page.locator("#company").fill("Empresa de prueba")
        page.locator("#country").fill("Paraguay")
        page.locator("#website").fill("https://example.com")
        page.locator("#processNeed").fill("Automatizar consultas repetitivas a través de WhatsApp.")
        page.locator("#contactMethod").fill("prueba@example.com")
        accepted = []
        def fake_formspree(route):
            accepted.append(route.request.post_data)
            route.fulfill(status=200, content_type="application/json", body='{"ok":true}')
        page.route("https://formspree.io/f/**", fake_formspree)
        page.locator("#submitContact").wait_for(state="visible")
        assert page.locator("#submitContact").is_enabled(), "Existing form config not enabled"
        page.locator("#submitContact").click()
        page.locator("#formStatus[data-state=success]").wait_for(timeout=10000)
        assert len(accepted) == 1
        assert "prueba@example.com" in accepted[0]
        assert "Esto no confirma todavía la entrega" in page.locator("#formStatus").inner_text()
        report["checks"].append({"form_validation_and_mock_provider_acceptance": "PASS", "actual_inbox_delivery": "NOT TESTED"})
        page.close()
        browser.close()
    server.shutdown()
    (OUT/"report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
