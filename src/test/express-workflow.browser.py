import asyncio,json,re
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
D=Path('/tmp/browser/express')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b,viewport={'width':1008,'height':646})
  page=await c.new_page(); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto('http://localhost:8080/organizations',wait_until='networkidle')
  await page.get_by_label('Нэр',exact=True).fill('Phase 3 UI verification')
  await page.get_by_label('Байршил',exact=True).fill('Улаанбаатар')
  await page.get_by_role('button',name='Бүртгэх',exact=True).click()
  await page.get_by_text('Phase 3 UI verification',exact=True).wait_for()
  await page.goto('http://localhost:8080/express-assessment',wait_until='networkidle')
  await page.get_by_label('Байгууллага',exact=True).select_option(label='Phase 3 UI verification')
  assert await page.get_by_label('Бизнесийн төрөл',exact=True).input_value()==''
  await page.get_by_label('Бизнесийн төрөл',exact=True).select_option('cafe')
  await page.get_by_role('button',name='Үнэлгээ эхлүүлэх',exact=True).click()
  await page.get_by_role('radiogroup').first.wait_for()
  assert await page.get_by_role('radio',checked=True).count()==0
  ids=await page.evaluate('''async()=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');const {data:a,error}=await s.from('quick_assessments').select('id,organization_id').eq('business_name','Phase 3 UI verification').single();if(error)throw error;return a;}''')
  D.joinpath('fixture.json').write_text(json.dumps(ids))
  await page.get_by_role('radio',name='Q01: 0 —',exact=False).click()
  await page.get_by_role('radio',name='Q02: 4 —',exact=False).click()
  await page.get_by_role('button',name='Дараах ангилал',exact=True).click()
  await page.get_by_text('Ангилал 2 / 8',exact=True).wait_for()
  await page.reload(wait_until='networkidle')
  await page.get_by_text('Ангилал 2 / 8',exact=True).wait_for()
  assert '2 / 30' in await page.locator('main').inner_text()
  await page.get_by_role('button',name=re.compile('Хууль эрх зүй ба хүнсний аюулгүй байдал')).click()
  await page.get_by_text('Ангилал 1 / 8',exact=True).wait_for()
  assert await page.get_by_role('radio',name='Q01: 0 —',exact=False).get_attribute('aria-checked')=='true'
  await page.screenshot(path=str(D/'draft.png'))
  await page.get_by_role('button',name=re.compile('Удирдлага, технологи ба өсөлтийн стратеги')).click()
  await page.get_by_text('Ангилал 8 / 8',exact=True).wait_for()
  await page.get_by_role('button',name='Хариултаа нягтлах',exact=True).click()
  await page.get_by_role('heading',name='Дуусгахын өмнөх баталгаажуулалт').wait_for()
  assert await page.get_by_role('button',name='Үнэлгээг дуусгах',exact=True).is_disabled()
  await page.get_by_role('button',name='Q03',exact=False).click()
  await page.get_by_text('Ангилал 1 / 8',exact=True).wait_for()
  for index,score in enumerate([4,3,2,1,4,0,1,3]):
   await page.get_by_text(f'Ангилал {index+1} / 8',exact=True).wait_for()
   groups=page.get_by_role('radiogroup')
   for n in range(await groups.count()):
    await groups.nth(n).get_by_role('radio',name=re.compile(f': {score} —')).click()
   if index<7:
    await page.get_by_role('button',name='Дараах ангилал',exact=True).click()
  await page.get_by_role('button',name='Хадгалаад гарах',exact=True).click()
  await page.wait_for_url('**/dashboard')
  await page.get_by_role('link',name='Үргэлжлүүлэх',exact=False).wait_for()
  await page.get_by_role('link',name='Үргэлжлүүлэх',exact=False).click()
  await page.get_by_text('Ангилал 8 / 8',exact=True).wait_for()
  assert '30 / 30' in await page.locator('main').inner_text()
  await page.get_by_role('button',name='Хариултаа нягтлах',exact=True).click()
  await page.get_by_role('heading',name='Дуусгахын өмнөх баталгаажуулалт').wait_for()
  assert await page.get_by_role('button',name='Үнэлгээг дуусгах',exact=True).is_disabled()
  await page.get_by_role('checkbox').check()
  await page.screenshot(path=str(D/'review.png'))
  await page.get_by_role('button',name='Үнэлгээг дуусгах',exact=True).click()
  await page.wait_for_url('**/express-results/*')
  await page.get_by_role('heading',name='Хөгжлийн шат',exact=True).wait_for()
  result=await page.evaluate('''async(id)=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');const {data:r,error}=await s.from('quick_score_results').select('total_score,maturity_level,category_scores').eq('assessment_id',id).single();if(error)throw error;return r;}''',ids['id'])
  assert result['total_score']==57.5 and result['maturity_level']=='DEVELOPING',result
  assert len(result['category_scores'])==8
  await page.reload(wait_until='networkidle')
  await page.get_by_role('heading',name='Хөгжлийн шат',exact=True).wait_for()
  await page.screenshot(path=str(D/'result-desktop.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  await page.set_viewport_size({'width':390,'height':844})
  await page.screenshot(path=str(D/'result-mobile.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  await page.goto('http://localhost:8080/dashboard',wait_until='networkidle')
  await page.get_by_role('link',name='Үр дүн',exact=False).wait_for()
  await page.screenshot(path=str(D/'history-mobile.png'))
  await page.get_by_role('link',name='Үр дүн',exact=False).click()
  await page.get_by_role('heading',name='Хөгжлийн шат',exact=True).wait_for()
  assert not errors,errors
  print('PASS signed-in start, no preselection, zero answers, saved category resume, review missing/confirmation guards, mixed completion 57.5 DEVELOPING, result reload, separate history, mobile no overflow, no page errors')
  print('RESULT URL',page.url)
  await b.close()
asyncio.run(main())
