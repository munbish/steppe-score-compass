import asyncio
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await signed_in_context(b);page=await c.new_page();await page.goto('http://localhost:8080/admin',wait_until='networkidle')
  await page.get_by_label('Эрх',exact=True).select_option('staff');await page.get_by_role('button',name='Эрх нэмэх',exact=True).click();await page.get_by_role('button',name='Ажилтан эрх хасах',exact=True).wait_for()
  await page.get_by_role('button',name='Ажилтан эрх хасах',exact=True).click();await page.get_by_role('button',name='Ажилтан эрх хасах',exact=True).wait_for(state='hidden')
  await page.get_by_label('Байгууллага',exact=True).select_option('b1000000-0000-4000-8000-000000000001');await page.get_by_role('button',name='Сонгосон хэрэглэгчийг нэмэх',exact=True).click();await page.get_by_role('button',name='Гишүүн хасах',exact=True).wait_for();await page.reload(wait_until='networkidle');await page.get_by_label('Байгууллага',exact=True).select_option('b1000000-0000-4000-8000-000000000001');assert await page.get_by_role('button',name='Гишүүн хасах',exact=True).count()==1
  await page.get_by_role('button',name='Гишүүн хасах',exact=True).click();await page.get_by_role('button',name='Гишүүн хасах',exact=True).wait_for(state='hidden')
  await page.get_by_role('button',name='Гарах',exact=True).click();await page.wait_for_url('**/auth');await page.goto('http://localhost:8080/admin',wait_until='networkidle');assert page.url.endswith('/auth'),page.url
  print('PASS admin role add/remove, membership persistence/remove, logout and protected-page reentry')
  await b.close()
asyncio.run(main())
