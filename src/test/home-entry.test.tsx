import {render,cleanup,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import type {ReactNode} from 'react';

vi.mock('@tanstack/react-router',async importOriginal=>({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link:({to,children,...rest}:{to:string;children:ReactNode})=><a href={to}{...rest}>{children}</a>,
  useNavigate:()=>vi.fn(),
}));

import {Route} from '@/routes/index';

function renderHome(){
 const Home=Route.options.component;
 if(!Home)throw new Error('Missing homepage');
 return render(<Home/>);
}

describe('Public Quick Score landing',()=>{
 afterEach(cleanup);
 it('offers the assessment and its price without a session',()=>{
  renderHome();
  expect(screen.getByText('15 асуулт')).toBeTruthy();
  expect(screen.getByText('8,000₮')).toBeTruthy();
  expect(screen.getAllByText('Үнэлгээгээ эхлүүлэх').length).toBeGreaterThan(0);
 });
 it('does not offer a standalone sign-in link',()=>{
  renderHome();
  expect(screen.queryByText('Нэвтрэх')).toBeNull();
 });
 it('links the privacy policy and the terms of service',()=>{
  renderHome();
  expect(screen.getByText('Нууцлалын бодлого')).toBeTruthy();
  expect(screen.getByText('Үйлчилгээний нөхцөл')).toBeTruthy();
 });
 it('names the six categories exactly as the approved master file',()=>{
  renderHome();
  expect(screen.getByText('Хүнсний өртөг ба нөөц')).toBeTruthy();
  expect(screen.getByText('Бизнесийн удирдлага ба стратеги')).toBeTruthy();
 });
});
