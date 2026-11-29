"""WebKit mobile-viewport candidate smoke, using synthetic public API fixtures."""
import json
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:3000/Mythwrought-dev-hq/"
fixture = json.loads(Path(".local/snapshot.json").read_text())
d = next(x for x in fixture["developers"] if x["id"] == "gameplay")
t = fixture["generatedAt"]
source = "https://github.com/hdog960/Mythwrought/issues/538#issuecomment-1"
payload = dict(schemaVersion=1,publish=True,reportId="fixture-report-1",developerId=d["id"],
    assignmentId=d["assignmentId"],category=d["category"],sessionId="fixture-session-1",reportedAt=t,
    repository=d["repository"],branch=d["branch"],commit=d["head"],pull=d["pr"],outcome="development",
    execution=dict(state="complete",observedAt=t,evidence=source,readyToContinue=True),
    blockers=[],nextObjective="Fixture next step",continuation="Fixture continuation",
    roadmap=dict(revision="fixture-v1",milestones=[
        dict(id="a",label="Fixture A",kind="development",effort=1,complete=True),
        dict(id="b",label="Fixture B",kind="qualification",effort=3,complete=False)]))
row = dict(id=1,issue_url="https://api.github.com/repos/hdog960/Mythwrought/issues/538",html_url=source,
    user=dict(id=343768368),author_association="OWNER",created_at=t,updated_at=t,
    body="<!-- mythwrought-hq-report:v1 -->\n```json\n"+json.dumps(payload)+"\n```")
calls = []
def route_api(route):
    url = route.request.url
    calls.append(url)
    if "/issues/comments?" in url: data=[row]
    elif "/pulls?" in url: data=[dict(number=d["pr"],state="open",head=dict(ref=d["branch"],sha=d["head"],repo=dict(full_name=d["repository"])))]
    elif "/actions/runs?" in url: data=dict(workflow_runs=[])
    elif "/matching-refs/" in url: data=[dict(ref="refs/heads/"+d["branch"],object=dict(type="commit",sha=d["head"]))]
    else: data=[]
    route.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps(data))

with sync_playwright() as p:
    browser=p.webkit.launch()
    context=browser.new_context(viewport={"width":440,"height":956},is_mobile=True,has_touch=True,device_scale_factor=3)
    context.route("https://api.github.com/**",route_api)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(BASE+"#home")
    for title in ["Active Manual Developers","Paused Manual Developers","Automatic Developers","Codex Roadmaps"]:
        expect(page.get_by_role("heading",name=title,exact=True)).to_be_visible()
    expect(page.locator("[data-continue-assignment]")).to_have_count(10)
    for name in ["beasts","resonance","ascension"]:
        expect(page.locator('[data-continue-assignment="'+name+'"]')).to_be_disabled()
    expect(page.locator('[data-roadmap-progress="gameplay"]')).to_contain_text("25%")
    expect(page.locator('[data-continue-assignment="gameplay"]')).to_be_disabled()
    # Exercise one actual scheduled foreground interval; virtual time jumps can
    # also jump request deadlines. Capture evidence if the real cycle fails.
    try:
        expect(page.locator('[data-continue-assignment="gameplay"]')).to_be_enabled(timeout=155000)
        assert sum('/issues/comments?' in url for url in calls)>=2,calls
        assert any('/actions/runs?' in url for url in calls),calls
    except AssertionError:
        print('API observations:', calls)
        print('Readiness:', page.locator('[data-readiness-reason="gameplay"]').inner_text())
        print('Browser errors:', errors)
        raise
    for width,height in [(440,956),(956,440),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,height)
    page.wait_for_function("() => navigator.serviceWorker.controller !== null",timeout=20000)
    page.wait_for_function("""async () => !!(await (await caches.open('mythwrought-hq-data-v1')).match(new URL('data/snapshot.json',location.href)))""")
    context.set_offline(True)
    page.reload()
    expect(page.get_by_role("heading",name="Active Manual Developers",exact=True)).to_be_visible()
    expect(page.locator('[data-continue-assignment="gameplay"]')).to_be_disabled()
    assert not errors,errors
    print("PASS WebKit mobile layout, four groups, live fixture progress, readiness, offline reload")
    context.close()
    browser.close()
