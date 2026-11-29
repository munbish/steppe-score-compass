"""Live permission regression checks. Run after signing in a temporary test user.
ROLE_CASE=owner|staff|consultant|super_admin python3 src/test/readiness.browser.py
Fixtures: b100...001 is outside membership; use an owned assessment created by UI.
Never log credentials. Test setup/cleanup uses Lovable's privileged data tools.
"""
import asyncio,os,json
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
OTHER='b1000000-0000-4000-8000-000000000001'
async def main():
 case=os.environ.get('ROLE_CASE','owner')
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await signed_in_context(b);page=await c.new_page()
  await page.goto('http://localhost:8080/organizations',wait_until='networkidle')
  assert '/auth' not in page.url,'Signed-in session required'
  result=await page.evaluate('''async({other,role})=>{
   const {supabase:s}=await import('/src/integrations/supabase/client.ts');
   const orgs=await s.from('organizations').select('id,name');
   const versions=await s.from('scoring_versions').select('version');
   const otherOrg=await s.from('organizations').select('id').eq('id',other);
   const attempts={};
   for(const table of ['assessments','assessment_answers','financial_records','business_profiles','score_results','recommendations','uploaded_documents','orders','payments']){
    const r=await s.from(table).select('*').eq('organization_id',other);attempts[table]={count:r.data?.length,error:r.error?.code??null};
   }
   const own=orgs.data?.find(o=>o.id!==other);
   let saved=null,coverage=null,overall=null,financial=null;
   if(own){
    const answers=Object.fromEntries(['financial','operations','sales','marketing','customer','hr','safety'].flatMap(cat=>Array.from({length:10},(_,i)=>[`${cat}-${String(i+1).padStart(2,'0')}`,5])));
    const r=await s.rpc('save_assessment_bundle',{_payload:{organization_id:own.id,step:6,complete:true,profile:{owner:'Permission verification'},financial:{revenue:1000,foodCost:300},answers,notes:{}}});
    saved={id:r.data,error:r.error?.message??null};
    const read=await s.from('score_results').select('coverage,overall,kpis').eq('assessment_id',r.data).maybeSingle();coverage=read.data?.coverage;overall=read.data?.overall;financial=read.data?.kpis;
   }
   const writeOther=await s.rpc('save_assessment_bundle',{_payload:{organization_id:other,step:1,complete:false,profile:{},financial:{},answers:{},notes:{}}});
   const forge=await s.from('score_results').insert({assessment_id:crypto.randomUUID(),organization_id:own?.id??other,overall:100});
   const admin=await s.rpc('has_role',{_user_id:(await s.auth.getUser()).data.user.id,_role:'super_admin'});
   const promote=admin.data?{error:{code:'skipped'}}:await s.from('user_roles').insert({user_id:(await s.auth.getUser()).data.user.id,role:'super_admin'});
   return {orgs:orgs.data,versions:versions.data,other:otherOrg.data,attempts,saved,coverage,overall,financial,writeOtherDenied:!!writeOther.error,forgeDenied:!!forge.error,promoteDenied:!!promote.error};
  }''',{'other':OTHER,'role':case})
  if case in ['owner','staff']:
   assert result['other']==[],result
   assert result['versions']==[],result
   assert result['writeOtherDenied'],result
   assert all(v['count']==0 and not v['error'] for v in result['attempts'].values()),result
  if case=='consultant':
   assert len(result['orgs'])==1 and result['orgs'][0]['id']==OTHER,result
   assert result['versions'][0]['version']=='1.0',result
   assert not result['writeOtherDenied'],result
   # A membership in an unassigned organization must not bypass assignment.
  if case=='super_admin':
   assert len(result['orgs'])>=2,result
   assert result['versions'][0]['version']=='1.0',result
   assert not result['writeOtherDenied'],result
  if case in ['owner','staff','super_admin']:
   assert result['saved']['id'] and result['coverage']==100 and result['overall']==100,result
   assert result['financial']['foodCost']==30,result
  assert result['forgeDenied'] and result['promoteDenied'],result
  if case=='staff':
   assert await page.get_by_role('button',name='Бүртгэх',exact=True).count()==0
  if case=='super_admin':
   await page.goto('http://localhost:8080/admin',wait_until='networkidle')
   assert await page.get_by_role('heading',name='Эрх ба гишүүнчлэл').count()==1
  else:
   assert await page.get_by_role('link',name='Админ самбар',exact=True).count()==0
  Path('/tmp/browser/readiness').mkdir(parents=True,exist_ok=True)
  await page.screenshot(path=f'/tmp/browser/readiness/{case}.png')
  print('PASS',case,'live permission checks and result persistence')
  await b.close()
asyncio.run(main())
