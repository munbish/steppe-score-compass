import asyncio
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await b.new_context();page=await c.new_page()
  for path in ['dashboard','organizations','assessments','reports','admin','crm','settings']:
   await page.goto('http://localhost:8080/'+path,wait_until='networkidle');assert page.url.endswith('/auth'),(path,page.url)
  await page.goto('http://localhost:8080/reset-password',wait_until='networkidle');assert await page.get_by_text('Сэргээх холбоос хүчингүй эсвэл хугацаа дууссан байна.',exact=True).count()==1
  r=await page.evaluate('''async()=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');const results={};for(const t of ['organizations','assessments','financial_records','profiles','scoring_versions']){const r=await s.from(t).select('*');results[t]=!!r.error||r.data?.length===0}const r=await s.rpc('save_assessment_bundle',{_payload:{}});return {reads:results,writeDenied:!!r.error}}''');assert all(r['reads'].values()) and r['writeDenied'],r
  print('PASS unauthenticated route and data access; invalid password recovery link blocked')
  for viewport in [{'width':1008,'height':646},{'width':390,'height':844}]:
   sc=await signed_in_context(b,viewport=viewport);pg=await sc.new_page();await pg.goto('http://localhost:8080/dashboard',wait_until='networkidle');assert await pg.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),viewport
   await pg.screenshot(path=f'/tmp/browser/readiness/dashboard-{viewport["width"]}.png')
   if viewport['width']==390:
    await pg.get_by_role('button',name='Цэс',exact=True).click();assert await pg.get_by_role('link',name='Тохиргоо',exact=True).is_visible()
   await sc.close()
  print('PASS desktop/mobile width and mobile menu')
  await b.close()
asyncio.run(main())
