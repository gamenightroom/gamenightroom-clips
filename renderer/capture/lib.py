import json, time, os
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8787'
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
def phone(browser, w=402, h=660, dpr=3):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=True, has_touch=True, user_agent=UA)
    return ctx
def controls(page):
    return page.evaluate('''() => [...document.querySelectorAll('button, a, [role=button], input')].filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight; }).map(e => { const r = e.getBoundingClientRect(); return {tag: e.tagName, text: (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 60), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)}; })''')
def shot(page, path):
    page.screenshot(path=path)
