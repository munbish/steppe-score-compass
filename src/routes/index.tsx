import {useEffect} from 'react';
import {useSession} from '@/components/session';
import {createFileRoute,useNavigate} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {ScoreDashboard} from '@/components/score-dashboard';
import {demoAnswers,demoFinancial} from '@/lib/scoring';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/')({head:()=>pageHead('Хүнсний бизнесийн оношилгоо','Монголын хүнсний үйлчилгээний бизнесийн гүйцэтгэлийг 70 шалгуураар хэмжиж, санхүүгийн KPI, эрсдэл ба сайжруулах боломжийг тодорхойлно.'),component:Home});
function Home(){const {user}=useSession();const navigate=useNavigate();useEffect(()=>{if(user)navigate({to:'/dashboard',replace:true})},[user,navigate]);return <AppShell><ScoreDashboard demo answers={demoAnswers} financial={demoFinancial} company="Жишээ ресторан ХХК" type="restaurant" location="Улаанбаатар, Сүхбаатар дүүрэг" period="2026-10"/></AppShell>}
