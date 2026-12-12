"""Real-browser check (Chrome via Playwright): serves frontend/ on :8000 and a fake API on :5080.
 A. every HTML page loads without script errors or missing local files
 B. the login / register / verify / invitation / settings flows reach the API with the right requests
 D. every pages/app page has the same sidebar + top bar; task sub-pages keep the task id in their tab links
Run: python3 frontend/tests/browser_check.py   (needs playwright + Chrome)"""
import json, os, pathlib, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
procs = []
import atexit
atexit.register(lambda: [q.terminate() for q in procs])

def start(cmd, cwd):
    p = subprocess.Popen(cmd, cwd=cwd, stdout=subprocess.DEVNULL, stderr=(open(os.environ["FAKE_STDERR"], "ab") if os.environ.get("FAKE_STDERR") else subprocess.DEVNULL))
    procs.append(p); return p

def wait_for(url, tries=50):
    for _ in range(tries):
        try: urllib.request.urlopen(url, timeout=1); return
        except Exception: time.sleep(0.2)
    raise RuntimeError(f"{url} did not start")

start(["python3", "-m", "http.server", "8000", "--bind", "127.0.0.1"], ROOT)
start(["node", str(ROOT / "tests/fake-api.mjs"), "5080", "--signed-in"], ROOT)
wait_for("http://127.0.0.1:8000/index.html")
time.sleep(0.8)

def fake(path):
    return json.load(urllib.request.urlopen("http://127.0.0.1:5080" + path))["data"]

def fake_log():
    return fake("/__fake/log")

SESSION = {"userId": "u", "name": "Mona Adel", "email": "mona@example.com", "workspaceType": "freelancer",
           "workspace": "Mona Studio", "workspaceId": "w", "role": "owner", "live": True}
failures = []

def check(name, cond, detail=""):
    print(("  ok   " if cond else "  FAIL ") + name + (f"  -> {detail}" if (detail and not cond) else ""))
    if not cond: failures.append(name)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_PATH", "/usr/bin/google-chrome"), headless=True, args=["--no-sandbox"])

    def new_page(seed_session=False, mode="api"):
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        ctx.route("**/*", lambda route: route.abort() if not route.request.url.startswith(("http://127.0.0.1", "http://localhost", "data:")) else route.continue_())
        if seed_session:
            ctx.add_init_script(f"sessionStorage.setItem('tf:session', {json.dumps(json.dumps(SESSION))});")
        if mode == "demo":
            ctx.add_init_script("window.TASKFLOW_CONFIG = { useApi: false };")
        page = ctx.new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(f"pageerror: {e} @ {(getattr(e, 'stack', '') or '').splitlines()[1].strip() if len((getattr(e, 'stack', '') or '').splitlines()) > 1 else ''}"))
        page.on("requestfailed", lambda r: page.errors.append(f"requestfailed: {r.url}") if r.url.startswith("http://127.0.0.1:8000") else None)
        page.on("response", lambda r: page.errors.append(f"{r.status}: {r.url}") if r.status >= 400 and r.url.startswith("http://127.0.0.1:8000") else None)
        return ctx, page

    # The fake API now holds a workspace, projects, tasks ... so data pages have something to show.
    seed = fake("/__fake/seed")
    SESSION.update(userId=seed["user"]["id"], workspaceId=seed["workspaceId"], workspace="Creative Studio")

    # ---------- A. every page loads ----------
    pages = sorted(p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*.html") if "tests" not in p.parts and "tools" not in p.parts)
    if os.environ.get("SKIP_PAGES"):
        pages = []   # quick run: flows only
    elif os.environ.get("ONLY_PAGES"):
        pages = [p for p in pages if any(k in p for k in os.environ["ONLY_PAGES"].split(","))]   # e.g. ONLY_PAGES=scheduling/,clients/
    bad = {}
    for mode in ("api", "demo"):
        for rel in pages:
            ctx, page = new_page(seed_session=rel.startswith(("pages/app", "pages/onboarding")), mode=mode)
            try:
                page.goto(f"http://127.0.0.1:8000/{rel}", wait_until="load", timeout=15000)
                page.wait_for_timeout(250)
            except Exception as e:
                page.errors.append(f"goto: {e}")
            if page.errors: bad[f"{mode}:{rel}"] = page.errors[:3]
            ctx.close()
    print(f"A. loaded {len(pages)} pages x 2 modes")
    check("no script errors / missing local files on any page", not bad, json.dumps(bad, indent=1)[:1800])

    # ---------- C. live data pages (seeded fake API) ----------
    exec(open(ROOT / "tests" / "browser_live_checks.py").read())
    fake("/__fake/reset")

    # ---------- B0. landing page (public, no sign-in) ----------
    fake("/__fake/signout")
    for mode in ("api", "demo"):
        ctx, page = new_page(mode=mode)
        page.goto("http://127.0.0.1:8000/index.html"); page.wait_for_timeout(600)
        check(f"landing ({mode}): stays on index.html, no redirect", page.url.endswith("/index.html"), page.url)
        check(f"landing ({mode}): headline + brand lockup + CTAs", "entire workflow" in page.inner_text("h1") and page.locator("img.tf-brand-lockup").count() >= 2 and page.locator("a[href='pages/auth/register.html']").count() >= 1)
        page.click("#themeToggle"); page.wait_for_timeout(200)
        check(f"landing ({mode}): theme toggle switches to dark", page.evaluate("document.documentElement.dataset.theme") == "dark")
        for target in ("pages/public/pricing.html", "pages/auth/login.html"):
            page.goto(f"http://127.0.0.1:8000/index.html"); page.click(f"nav a[href='{target}']"); page.wait_for_timeout(500)
            check(f"landing ({mode}): nav link -> {target}", page.url.endswith(target), page.url)
        check(f"landing ({mode}): no script errors", not page.errors, str(page.errors[:2]))
        ctx.close()

    # signed-in visitor: the landing page keeps them signed in and offers Overview; login/register send them home
    fake("/__fake/seed"); fake("/__fake/signin")   # an account that already has a workspace
    ctx, page = new_page(mode="api")
    page.goto("http://127.0.0.1:8000/index.html"); page.wait_for_timeout(1200)
    check("landing (signed in): stays on index.html and shows Go to Overview instead of Log In", page.url.endswith("/index.html") and page.locator("a:has-text('Go to Overview')").count() >= 1 and page.locator("nav a[href$='auth/login.html']").count() == 0, page.url)
    page.click("a:has-text('Go to Overview') >> nth=0"); page.wait_for_timeout(1200)
    check("landing (signed in): Go to Overview opens the dashboard", "/pages/app/dashboard/" in page.url, page.url)
    page.goto("http://127.0.0.1:8000/pages/auth/login.html"); page.wait_for_timeout(1200)
    check("login page (already signed in): redirects to the dashboard", "/pages/app/dashboard/" in page.url, page.url)
    page.goto("http://127.0.0.1:8000/pages/app/dashboard/index.html"); page.wait_for_timeout(800)
    check("dashboard: sidebar logo links to Overview, not the landing page", page.evaluate("document.querySelector('a.tf-sidebar__brand').getAttribute('href')") == "../dashboard/index.html")
    ctx.close()
    fake("/__fake/reset"); fake("/__fake/signout")

    # ---------- B. flows (API mode) ----------
    ctx, page = new_page()
    page.goto("http://127.0.0.1:8000/pages/auth/login.html")
    page.fill("#login-email", "mona@example.com"); page.fill("#login-password", "wrong")
    page.click("#login-form button[type=submit]"); page.wait_for_timeout(600)
    alert = page.inner_text("#login-alert")
    check("login: wrong password shows the server message", "Invalid email or password" in alert, alert)
    check("login: stays on the login page", page.url.endswith("login.html"), page.url)
    page.fill("#login-password", "ok")
    page.click("#login-form button[type=submit]"); page.wait_for_url("**/choose-workspace-type.html", timeout=8000)
    check("login: new account (no workspace) is sent to onboarding", True)
    session = json.loads(page.evaluate("sessionStorage.getItem('tf:session') || localStorage.getItem('tf:session')"))
    check("login: UI cache holds no token/password", not any(k in json.dumps(session).lower() for k in ("token", "password")), json.dumps(session))
    ctx.close()

    fake("/__fake/signout")   # a signed-in visitor is redirected away from register
    ctx, page = new_page()
    page.goto("http://127.0.0.1:8000/pages/auth/register.html")
    page.fill("#register-name", "Omar Nabil"); page.fill("#register-email", "omar@example.com")
    page.fill("#register-password", "Str0ng!Pass1"); page.fill("#register-confirm", "Str0ng!Pass1")
    page.check("#register-terms"); page.click("#register-form button[type=submit]")
    page.wait_for_url("**/verify-email.html", timeout=8000)
    check("register: reaches verify-email", True)
    check("verify-email: no fake 'open email' button in API mode", page.is_hidden("#open-email-button"))
    ctx.close()

    ctx, page = new_page()
    page.goto("http://127.0.0.1:8000/pages/auth/email-verified.html?userId=u1&token=good"); page.wait_for_timeout(700)
    check("email-verified: good link -> success + 'Sign In to Continue'", page.is_visible("#verified-success") and "Sign In" in page.inner_text("#verified-success"))
    page.goto("http://127.0.0.1:8000/pages/auth/email-verified.html?userId=u1&token=bad"); page.wait_for_timeout(700)
    check("email-verified: bad link -> error state", page.is_visible("#verified-error"))
    ctx.close()

    ctx, page = new_page()
    page.goto("http://127.0.0.1:8000/pages/auth/accept-team-invitation.html?token=abc"); page.wait_for_timeout(900)
    body = page.inner_text("body")
    check("team invitation: shows workspace + inviter from the API preview", "Globiq Team" in body and "Ahmed" in body, body[:300])
    check("team invitation: signed-out visitor is asked to sign in", "Sign in or create an account" in body, body[:300])
    ctx.close()

    ctx, page = new_page(seed_session=True)
    page.goto("http://127.0.0.1:8000/pages/auth/login.html")  # signs in so the fake API accepts the cookie-less calls
    page.fill("#login-email", "mona@example.com"); page.fill("#login-password", "ok"); page.click("#login-form button[type=submit]"); page.wait_for_timeout(1200)
    page.goto("http://127.0.0.1:8000/pages/auth/accept-team-invitation.html?token=abc"); page.wait_for_timeout(900)
    page.click("#invite-accept"); page.wait_for_timeout(900)
    check("team invitation: accept -> success state", "Invitation accepted" in page.inner_text("body"), page.inner_text("body")[:200])
    page.goto("http://127.0.0.1:8000/pages/app/settings/security.html"); page.wait_for_timeout(800)
    page.goto("http://127.0.0.1:8000/pages/app/tasks/templates.html"); page.wait_for_timeout(800)
    check("task templates (wired to task-templates endpoints): no sample-data banner in API mode", page.locator("[data-sample-banner]").count() == 0)
    page.goto("http://127.0.0.1:8000/pages/app/settings/profile.html"); page.wait_for_timeout(800)
    check("settings (connected): no sample-data banner", page.locator("[data-sample-banner]").count() == 0)
    page.goto("http://127.0.0.1:8000/pages/app/settings/security.html"); page.wait_for_timeout(800)
    check("security: current-password field is visible in API mode", page.locator("#email-password").count() == 1 and not page.locator("[data-live-only]").first.get_attribute("hidden"))
    ctx.close()

    ctx, page = new_page(seed_session=True, mode="demo")
    page.goto("http://127.0.0.1:8000/pages/app/dashboard/index.html"); page.wait_for_timeout(800)
    check("dashboard in demo mode: no banner", page.locator("[data-sample-banner]").count() == 0)
    ctx.close()


    # ---------- D. one shared app shell on every signed-in page, task sub-pages interlinked ----------
    SHELL_JS = """() => { const a = document.querySelector('aside#app-sidebar.tf-sidebar'); if (!a) return null;
      return { w: Math.round(a.getBoundingClientRect().width), links: [...a.querySelectorAll('a.tf-sidebar__link')].map(x => x.textContent.trim()).join('|'),
               top: !!document.querySelector('.tf-app__main > header.tf-topbar') }; }"""
    shell_sigs = {}
    app_pages = sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "pages" / "app").rglob("*.html"))
    for rel in app_pages:
        ctx, page = new_page(seed_session=True, mode="demo")
        try:
            page.goto(f"http://127.0.0.1:8000/{rel}", wait_until="load", timeout=15000); page.wait_for_timeout(600)
            shell_sigs[rel] = json.dumps(page.evaluate(SHELL_JS), sort_keys=True)
        except Exception as e:
            shell_sigs[rel] = f"error {e}"[:80]
        ctx.close()
    groups = {}
    for rel, sig in shell_sigs.items(): groups.setdefault(sig, []).append(rel)
    check(f"same sidebar (width, links) + top bar on all {len(app_pages)} app pages", len(groups) == 1 and "null" not in next(iter(groups)),
          json.dumps({k[:90]: v[:4] for k, v in groups.items()})[:600])

    TASK_STRIP = ["details", "edit", "checklists", "comments", "attachments", "activity"]
    ctx, page = new_page(seed_session=True, mode="demo")
    broken = []
    for cur in TASK_STRIP:
        page.goto(f"http://127.0.0.1:8000/pages/app/tasks/{cur}.html?taskId=TASK-128"); page.wait_for_timeout(500)
        for other in TASK_STRIP:
            href = page.evaluate("(n) => [...document.querySelectorAll('.task-section-links a')].map(a => a.getAttribute('href')).find(h => h.split('?')[0] === n + '.html') || null", other)
            if other != cur and (not href or "taskId=TASK-128" not in href): broken.append(f"{cur}->{other}: {href}")
    check("task sub-pages link to each other and keep the task id", not broken, "; ".join(broken[:5]))
    ctx.close()

    browser.close()

for p in procs: p.terminate()
print(f"\n{'FAILED: ' + ', '.join(failures) if failures else 'all browser checks passed'}")
sys.exit(1 if failures else 0)
