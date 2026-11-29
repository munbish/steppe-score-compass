import {render,waitFor,cleanup} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';

const {navigate,session}=vi.hoisted(()=>({navigate:vi.fn(),session:{user:null as {id:string}|null,loading:false}}));
vi.mock('@/components/session',()=>({useSession:()=>session}));
vi.mock('@tanstack/react-router',async importOriginal=>({...await importOriginal<typeof import('@tanstack/react-router')>(),useNavigate:()=>navigate}));

import {Route} from '@/routes/index';

function renderHome(){
 const Home=Route.options.component;
 if(!Home)throw new Error('Missing homepage');
 return render(<Home/>);
}

describe('Homepage entry',()=>{
 beforeEach(()=>{navigate.mockReset();session.user=null;session.loading=false});
 afterEach(cleanup);
 it('opens registration and sign-in for visitors',async()=>{
  renderHome();
  await waitFor(()=>expect(navigate).toHaveBeenCalledWith({to:'/auth',replace:true}));
 });
 it('preserves the workspace entry for signed-in users',async()=>{
  session.user={id:'signed-in-user'};
  renderHome();
  await waitFor(()=>expect(navigate).toHaveBeenCalledWith({to:'/dashboard',replace:true}));
 });
 it('waits for the session before choosing a destination',()=>{
  session.loading=true;
  const {rerender}=renderHome();
  expect(navigate).not.toHaveBeenCalled();
  session.loading=false;
  const Home=Route.options.component;
  if(!Home)throw new Error('Missing homepage');
  rerender(<Home/>);
  expect(navigate).toHaveBeenCalledWith({to:'/auth',replace:true});
 });
});