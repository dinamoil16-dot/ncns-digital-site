"""Check the built NCNS site in Chromium. Provider requests are intercepted."""

import functools
import http.server
import json
import os
from pathlib import Path
import shutil
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
OUT = Path(os.environ.get("NCNS_QA_OUTPUT", ROOT / "docs/qa/latam-onepage"))
TITLE = "Agentes de IA y Automatización para Empresas | NCNS Digital"
DESCRIPTION = "NCNS Digital implementa agentes de IA para WhatsApp, voz, ventas y procesos operativos en empresas de Latinoamérica."
WHATSAPP_MESSAGE = "Hola, quiero conocer cómo NCNS Digital podría automatizar un proceso de mi empresa."
CONFIG = json.loads((DIST / "contact-config.json").read_text())
FORM_URL = "https://formspree.io/f/ncns-test-only"
FIELDS = ["name", "company", "country", "website", "process", "contact"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def check_release():
    sitemap = (DIST / "sitemap.xml").read_text()
    assert "<loc>https://ncns.digital/</loc>" in sitemap
    assert "/solutions/" not in sitemap
    assert "/solutions/ /#services 301" in (DIST / "_redirects").read_text()
    for name in ["solutions", "docs", "tests", "main.js", "contact.js"]:
        assert not (DIST / name).exists(), name


def check_layout(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce",
                            is_mobile=width <= 390, has_touch=width <= 800)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.on("requestfailed", lambda request: errors.append(request.url))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if not response.ok else None)
    assert page.goto(base, wait_until="networkidle").ok
    assert page.title() == TITLE
    expect(page.locator('meta[name="description"]')).to_have_attribute("content", DESCRIPTION)
    expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", "https://ncns.digital/")
    expect(page.locator("html")).to_have_attribute("lang", "es")
    assert page.locator("h1").all_text_contents() == ["Agentes de IA que atienden, llaman y ejecutan trabajo real."]
    assert page.locator("main section").evaluate_all("(els) => els.map(e => e.id)") == [
        "home", "problems", "services", "process", "control", "contact"
    ]
    assert page.locator("#primaryNavigation a").all_text_contents() == ["Soluciones", "Cómo funciona", "Contacto"]
    assert page.locator("#contactForm [name]").evaluate_all("(els) => els.map(e => e.name)") == FIELDS
    assert page.locator(".hero-scene img").evaluate("(img) => img.complete && img.naturalWidth > 0")
    assert page.locator(".hero-copy h1").evaluate("(el) => getComputedStyle(el).animationName === 'none'")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), width
    assert page.evaluate("document.querySelector('.hero-copy').getBoundingClientRect().bottom <= document.querySelector('.hero').getBoundingClientRect().bottom"), width

    page.keyboard.press("Tab")
    expect(page.get_by_text("Saltar al contenido")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("main")).to_be_focused()
    menu = page.locator("#menuToggle")
    nav = page.locator("#primaryNavigation")
    if width <= 800:
        menu.focus()
        page.keyboard.press("Enter")
        expect(menu).to_have_attribute("aria-expanded", "true")
        page.keyboard.press("Escape")
        expect(menu).to_be_focused()
        expect(nav).to_be_hidden()
        page.keyboard.press("Enter")
    nav.get_by_text("Soluciones", exact=True).click()
    expect(page.locator("#services")).to_be_focused()
    artwork = page.locator("#services .solution-art")
    expect(artwork).to_have_count(3)
    sources = set()
    for image in artwork.all():
        image.scroll_into_view_if_needed()
        page.wait_for_function("(src) => [...document.images].some(img => img.getAttribute('src') === src && img.complete && img.naturalWidth > 0)", arg=image.get_attribute("src"))
        sources.add(image.get_attribute("src"))
        assert image.evaluate("(img) => getComputedStyle(img).objectFit === 'contain'")
    assert len(sources) == 3
    if width <= 800:
        expect(nav).to_be_hidden()
    page.locator(".brand[href='#home']").click()
    expect(page.locator("#home")).to_be_focused()
    page.locator(".hero-actions a[href='#contact']").click()
    expect(page.locator("#contact")).to_be_focused()

    for link in page.locator("a[href^='#']").all():
        target = link.get_attribute("href")
        assert page.locator(target).count() == 1, target
    for link in page.locator(".whatsapp-link").all():
        url = urlsplit(link.get_attribute("href"))
        assert url.netloc == "wa.me" and url.path == urlsplit(CONFIG["whatsappUrl"]).path
        assert parse_qs(url.query) == {"text": [WHATSAPP_MESSAGE]}
        expect(link).to_be_visible()
    expect(page.locator(".footer a[href^='mailto:']")).to_have_attribute("href", "mailto:ncns.digital@gmail.com")
    expect(page.locator(".footer a[href*='instagram.com']")).to_have_attribute("href", CONFIG["instagramUrl"])
    linkedin = page.locator("#founderLinkedIn")
    if CONFIG["founderLinkedInApproved"]:
        expect(linkedin).to_be_visible()
        expect(linkedin).to_have_attribute("href", CONFIG["founderLinkedInUrl"])
    else:
        expect(linkedin).to_be_hidden()
    for route in ("privacy.html", "terms.html", "404.html"):
        legal = page.request.get(base + route)
        assert legal.ok and '<html lang="es">' in legal.text()
    assert not errors, errors

    page.goto(base, wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.screenshot(path=OUT / f"site-{width}.png", full_page=True, animations="disabled")
    if width in (1440, 390):
        page.screenshot(path=OUT / f"first-screen-{width}.png", animations="disabled")
    page.close()
    return {"width": width, "layout_navigation_keyboard_console": "PASS"}


def fill_form(page):
    values = {
        "Nombre": "Prueba NCNS",
        "Empresa": "Empresa de prueba",
        "País": "Paraguay",
        "¿Qué proceso quieres mejorar?": "Automatizar las consultas repetitivas.",
        "WhatsApp o email": "incompleto",
    }
    for label, value in values.items():
        page.get_by_label(label, exact=True).fill(value)


def check_form(browser, base):
    page = browser.new_page()
    endpoint_requests = []
    page.route("https://formspree.io/**", lambda route: (endpoint_requests.append(route.request.url), route.abort()))
    page.route("**/contact-config.json", lambda route: route.fulfill(json={
        **CONFIG, "formEnabled": True, "formDeliveryVerified": False,
    }))
    page.goto(base, wait_until="networkidle")
    expect(page.get_by_role("button", name="Solicitar diagnóstico")).to_be_disabled()
    expect(page.get_by_role("status")).to_contain_text("pendiente de una prueba de recepción")
    page.locator("form").evaluate("(form) => form.requestSubmit()")
    assert not endpoint_requests
    page.close()

    page = browser.new_page()
    page.route("**/contact-config.json", lambda route: route.fulfill(json={
        **CONFIG, "formEnabled": True, "formDeliveryVerified": True, "formEndpoint": FORM_URL,
        "founderLinkedInApproved": True, "founderLinkedInUrl": "https://www.linkedin.com/in/ncns-test-only/",
    }))
    accepted = []
    def mock_provider(route):
        accepted.append(route.request.post_data)
        responses = [(429, {"error": "rate limit"}), (200, {"ok": False}), (200, {"ok": True})]
        code, body = responses[len(accepted) - 1]
        route.fulfill(status=code, json=body)

    page.route("https://formspree.io/**", mock_provider)
    page.goto(base, wait_until="networkidle")
    expect(page.locator("#founderLinkedIn")).to_have_attribute("href", "https://www.linkedin.com/in/ncns-test-only/")
    button = page.get_by_role("button", name="Solicitar diagnóstico")
    expect(button).to_be_enabled()

    name = page.get_by_label("Nombre", exact=True)
    name.focus()
    for field in ["Empresa", "País", "Sitio web — opcional", "¿Qué proceso quieres mejorar?", "WhatsApp o email"]:
        page.keyboard.press("Tab")
        expect(page.get_by_label(field, exact=True)).to_be_focused()
    fill_form(page)
    button.focus()
    page.keyboard.press("Enter")
    expect(page.get_by_label("WhatsApp o email", exact=True)).to_be_focused()
    assert not accepted

    page.get_by_label("WhatsApp o email", exact=True).fill("+595 999 000 000")
    button.click()
    expect(page.get_by_role("status")).to_contain_text("demasiadas solicitudes")
    expect(button).to_be_enabled()
    assert "+595 999 000 000" in accepted[0]
    assert 'name="website"' not in accepted[0]

    page.get_by_label("Sitio web — opcional").fill("https://example.com")
    page.get_by_label("WhatsApp o email", exact=True).fill("prueba@example.com")
    button.click()
    expect(page.get_by_role("status")).to_contain_text("No pudimos confirmar")
    expect(page.get_by_label("Empresa", exact=True)).to_have_value("Empresa de prueba")
    button.click()
    expect(page.get_by_role("status")).to_contain_text("Formspree aceptó")
    expect(page.get_by_role("button", name="Solicitud aceptada")).to_be_disabled()
    assert len(accepted) == 3
    assert 'name="email"\r\n\r\nprueba@example.com' in accepted[-1]
    for field in FIELDS:
        assert f'name="{field}"' in accepted[-1]
    page.close()
    return {"form_gate_validation_mock_429_rejected_200_accepted_200": "PASS", "real_inbox_delivery": "NOT TESTED"}


if __name__ == "__main__":
    check_release()
    OUT.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(QuietHandler, directory=str(DIST))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
                checks = [check_layout(browser, base, width, height) for width, height in
                          [(1440, 900), (1024, 768), (768, 1024), (390, 844), (360, 780)]]
                no_js = browser.new_page(java_script_enabled=False, viewport={"width": 390, "height": 844})
                no_js.goto(base)
                expect(no_js.get_by_role("link", name="Soluciones")).to_be_visible()
                expect(no_js.get_by_role("button", name="Solicitar diagnóstico")).to_be_disabled()
                no_js.close()
                checks.append(check_form(browser, base))
                browser.close()
        finally:
            server.shutdown()

    (OUT / "report.json").write_text(json.dumps(checks, indent=2) + "\n")
    print(json.dumps(checks, indent=2))
