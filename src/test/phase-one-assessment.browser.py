import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
D=Path('/tmp/browser/phase-one')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b)
  page=await c.new_page()
  errors=[]
  page.on('pageerror',lambda error: errors.append(str(error)))
  await page.goto('http://localhost:8080/organizations',wait_until='networkidle')
  assert '/auth' not in page.url
  await page.get_by_label('Нэр',exact=True).fill('Phase 1 assessment verification')
  await page.get_by_label('Байршил',exact=True).fill('Улаанбаатар')
  await page.get_by_role('button',name='Бүртгэх',exact=True).click()
  await page.get_by_text('Phase 1 assessment verification',exact=True).wait_for()
  await page.get_by_role('link',name='Шинэ үнэлгээ',exact=True).first.click()
  await page.get_by_label('Эзэмшигч / менежер').fill('Phase 1 test owner')
  await page.get_by_role('button',name='Хадгалаад үргэлжлүүлэх',exact=True).click()
  await page.get_by_label('Сарын орлого (₮)',exact=True).fill('1000')
  await page.get_by_label('Хүнсний зардал (₮)',exact=True).fill('300')
  await page.get_by_role('button',name='Хадгалаад үргэлжлүүлэх',exact=True).click()
  await page.get_by_role('button',name='Орлогын бүртгэл: 5 —',exact=False).click()
  await page.get_by_role('button',name='Хүнсний өртгийн хяналт: 0 —',exact=False).click()
  await page.get_by_role('button',name='Хадгалах',exact=True).click()
  await page.get_by_text('Хадгалагдлаа.',exact=True).first.wait_for()
  await page.reload(wait_until='networkidle')
  await page.get_by_text('Үнэлсэн: 2/70',exact=False).wait_for()
  await page.get_by_role('button',name='1. Профайл',exact=True).click()
  assert await page.get_by_label('Эзэмшигч / менежер').input_value()=='Phase 1 test owner'
  await page.get_by_role('button',name='2. Санхүү',exact=True).click()
  assert await page.get_by_label('Сарын орлого (₮)',exact=True).input_value()=='1000'
  assert await page.get_by_label('Хүнсний зардал (₮)',exact=True).input_value()=='300'
  for step in ['3. Санхүү','4. Үйл ажиллагаа','5. Борлуулалт','6. Бусад ангилал']:
   await page.get_by_role('button',name=step,exact=True).click()
   buttons=page.locator('button[aria-label*="5 —"]')
   for i in range(await buttons.count()):
    button=buttons.nth(i)
    # Already selected financial-01 must not be toggled back to missing.
    if 'bg-primary' not in (await button.get_attribute('class') or ''):
     await button.click()
  await page.get_by_role('button',name='Үнэлгээг дуусгах',exact=True).click()
  await page.wait_for_url('**/dashboard')
  await page.get_by_text('70 / 70 шалгуур үнэлэгдсэн',exact=True).wait_for()
  result=await page.evaluate('''async()=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');const {data:o,error}=await s.from('organizations').select('id,assessments(id,status,score_results(overall,coverage,kpis))').eq('name','Phase 1 assessment verification').single();if(error)throw error;return o;}''')
  assert len(result['assessments'])==1
  assessment=result['assessments'][0]
  assert assessment['status']=='completed'
  scores=assessment['score_results']
  assert scores['overall']==100 and scores['coverage']==100 and scores['kpis']['foodCost']==30
  D.joinpath('fixture.json').write_text(json.dumps({'organization_id':result['id'],'assessment_id':assessment['id']}))
  await page.screenshot(path=str(D/'completed-assessment.png'))
  assert not errors,errors
  print('PASS: signed-in organization registration, partial save/resume, all 70 criteria completion, persisted score=100 coverage=100 foodCost=30, dashboard readback; no page errors')
  await b.close()
asyncio.run(main())
