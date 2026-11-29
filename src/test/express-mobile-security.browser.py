import asyncio,json,re
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
D=Path('/tmp/browser/express')
async def main():
 ids=json.loads(D.joinpath('fixture.json').read_text())
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b,viewport={'width':390,'height':844})
  page=await c.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto(f"http://localhost:8080/express-results/{ids['id']}",wait_until='networkidle')
  await page.get_by_role('heading',name='Хөгжлийн шат',exact=True).wait_for()
  await page.screenshot(path=str(D/'result-mobile-fresh.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  await page.goto('http://localhost:8080/express-assessment',wait_until='networkidle')
  await page.get_by_label('Байгууллага',exact=True).select_option(label='Phase 3 UI verification')
  await page.get_by_label('Бизнесийн төрөл',exact=True).select_option('mining_camp_catering')
  await page.get_by_role('button',name='Үнэлгээ эхлүүлэх',exact=True).click()
  await page.get_by_role('radiogroup').first.wait_for()
  draft_id=await page.evaluate("new URL(location.href).searchParams.get('id')")
  D.joinpath('mobile-fixture.json').write_text(json.dumps({'id':draft_id,'organization_id':ids['organization_id']}))
  assert await page.get_by_role('radio').count()==20
  await page.get_by_role('radio',name='Q01: 4 —',exact=False).click()
  await page.get_by_role('button',name='Хадгалах',exact=True).click()
  await page.get_by_text('Ноорог хадгалагдсан',exact=True).wait_for()
  await page.get_by_role('radio',name='Q01: 4 —',exact=False).screenshot(path=str(D/'mobile-selected-answer.png'))
  await page.screenshot(path=str(D/'wizard-mobile.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  # Verify each option's label fits its fixed-height control.
  clipped=await page.locator('.express-answer').evaluate_all('(els)=>els.filter(e=>e.scrollWidth>e.clientWidth||e.scrollHeight>e.clientHeight).length')
  assert clipped==0,clipped
  await page.reload(wait_until='networkidle')
  assert await page.get_by_role('radio',name='Q01: 4 —',exact=False).get_attribute('aria-checked')=='true'
  await page.get_by_role('button',name='Хадгалаад гарах',exact=True).click()
  await page.wait_for_url('**/dashboard')
  await page.get_by_role('link',name='Үргэлжлүүлэх',exact=False).wait_for()
  await page.screenshot(path=str(D/'history-mobile-fresh.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  # Browser direct requests cannot rewrite finalized results or definitions.
  security=await page.evaluate('''async(fixture)=>{const {id,organization_id}=fixture;const {supabase:s}=await import('/src/integrations/supabase/client.ts');const d=await s.from('quick_score_results').update({total_score:100}).eq('assessment_id',id);const a=await s.rpc('save_quick_assessment',{_payload:{id,organization_id,answers:{Q01:0}}});const q=await s.from('quick_scoring_criteria').update({question_mn:'forged'}).eq('scoring_version','universal-1.1');return {directDenied:!!d.error,completedDenied:!!a.error,definitionsDenied:!!q.error};}''',ids)
  assert all(security.values()),security
  await page.goto('http://localhost:8080/express-results/00000000-0000-4000-8000-000000000001',wait_until='networkidle')
  await page.get_by_role('heading',name='Express үнэлгээ уншигдсангүй').wait_for()
  await page.screenshot(path=str(D/'not-authorized.png'))
  public=await b.new_context(viewport={'width':390,'height':844})
  anon=await public.new_page()
  await anon.goto(f"http://localhost:8080/express-results/{ids['id']}",wait_until='networkidle')
  await anon.wait_for_url('**/auth')
  print('PASS mobile wizard, all five unclipped choices, answer save/reload, mixed result framing, separate draft/completed history, no overflow; direct result/config writes denied; completed edit denied; localized unknown-record state; anonymous redirected to auth')
  print('UNEXPECTED PAGE ERRORS',errors)
  await b.close()
asyncio.run(main())
