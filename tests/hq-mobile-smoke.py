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
# Serve fixtures as real HTTP resources from the existing local server.
# The test-only URL mapping avoids browser interception after SW claim.
# Production JS and its real two-minute timer remain unchanged.
fixture_dir=Path("dist/fixture-github")
fixture_dir.mkdir(exist_ok=True)
for name,data in {
    "reports":[row],
    "pulls":[dict(number=d["pr"],state="open",head=dict(ref=d["branch"],sha=d["head"],repo=dict(full_name=d["repository"])))],
    "runs":dict(workflow_runs=[]),
    "refs":[dict(ref="refs/heads/"+d["branch"],object=dict(type="commit",sha=d["head"]))]
}.items():
    (fixture_dir/(name+".json")).write_text(json.dumps(data))
mapping = """(() => {
 const original=window.fetch.bind(window);
 window.fixtureCalls=[];
 window.fetch=async (url,options)=>{
   const text=String(url);
   if(!text.startsWith('https://api.github.com/repos/hdog960/Mythwrought/'))return original(url,options);
   const name=text.includes('/issues/comments?')?'reports':text.includes('/pulls?')?'pulls':text.includes('/actions/runs?')?'runs':text.includes('/matching-refs/')?'refs':null;
   if(!name)throw Error('Unexpected fixture endpoint');
   const record={name,at:Date.now(),state:'pending'};
   window.fixtureCalls.push(record);
   try{
      const response=await original(new URL('./fixture-github/'+name+'.json',location.href),options);
      record.state=String(response.status);return response;
   }catch(e){record.state='failed';throw e;}
 };
})();"""

with sync_playwright() as p:
    browser=p.webkit.launch()
    context=browser.new_context(viewport={"width":440,"height":956},is_mobile=True,has_touch=True,device_scale_factor=3)
    context.add_init_script(mapping)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(BASE+"#home")
    for title in ["Active Manual Developers","Paused Manual Developers","Automatic Developers","Codex Roadmaps"]:
        expect(page.get_by_role("heading",name=title,exact=True)).to_be_visible()
    expect(page.locator("[data-continue-assignment]")).to_have_count(12)
    for name in ["liquid","polish"]:
        expect(page.locator('[data-continue-assignment="'+name+'"]')).to_be_disabled()
    for minute in range(0,60,6):
        expect(page.get_by_text(f"Business :{minute:02d}",exact=True).first).to_be_visible()
    for name in ["beasts","resonance","ascension"]:
        expect(page.locator('[data-continue-assignment="'+name+'"]')).to_be_disabled()
    expect(page.locator('[data-roadmap-progress="gameplay"]')).to_contain_text("25%")
    expect(page.locator('[data-continue-assignment="gameplay"]')).to_be_disabled()
    # Exercise one actual scheduled foreground interval; virtual time jumps can
    # also jump request deadlines. Capture evidence if the real cycle fails.
    try:
        expect(page.locator('[data-continue-assignment="gameplay"]')).to_be_enabled(timeout=155000)
        calls=page.evaluate('window.fixtureCalls')
        reports=[x for x in calls if x['name']=='reports' and x['state']=='200']
        assert len(reports)>=2,calls
        assert reports[1]['at']-reports[0]['at']>=119000,calls
        assert any(x['name']=='runs' and x['state']=='200' for x in calls),calls
    except AssertionError:
        print('API observations:', page.evaluate('window.fixtureCalls'))
        print('Readiness:', page.locator('[data-readiness-reason="gameplay"]').inner_text())
        print('Browser errors:', errors)
        raise
    page.goto(BASE+"#more/brainstorm")
    expect(page.get_by_role("heading",name="AUTO BRAINSTORM",exact=True)).to_be_visible()
    expect(page.get_by_text("No developer discussions received.",exact=True)).to_be_visible()
    # Test-only populated board; no production ledger or publisher changes.
    page.evaluate("""async () => {
      const {brainstormPage}=await import('./brainstorm-page.mjs');
      const fixture={schemaVersion:1,state:'current',observedAt:new Date().toISOString(),events:[{id:'fixture-idea',thread:'fixture-idea',kind:'thread',lane:'business-slot-00',at:new Date().toISOString(),source:'https://github.com/hdog960/Mythwrought-dev-hq/issues/99#issuecomment-1',title:'Fixture concept',body:'Controlled fixture only',category:'World & Exploration',tags:['fixture']}],conflicts:[]};
      document.querySelector('main').replaceChildren(...brainstormPage(()=>{},fixture));
    }""")
    expect(page.get_by_role("heading",name="Fixture concept",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Export roadmap proposal draft")).to_have_count(0)
    page.get_by_label("Local creator review for Fixture concept").select_option("concept approved")
    with page.expect_download() as download:
        page.get_by_role("button",name="Export roadmap proposal draft").click()
    proposal=json.loads(Path(download.value.path()).read_text())
    assert proposal["developmentAuthorized"] is False and proposal["thread"]=="fixture-idea"
    page.goto(BASE+"#home")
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
