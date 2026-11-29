import {useEffect} from 'react';
import {useSession} from '@/components/session';
import {createFileRoute,useNavigate} from '@tanstack/react-router';
import {LoaderCircle} from 'lucide-react';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/')({staticData:{sitemap:true},head:()=>pageHead('Бүртгүүлэх, нэвтрэх','FOOD BIZ SCORE MONGOLIA платформд бүртгүүлж эсвэл нэвтэрч бизнесийн үнэлгээгээ эхлүүлнэ.'),component:Home});
function Home(){const {user,loading}=useSession();const navigate=useNavigate();useEffect(()=>{if(!loading)void navigate({to:user?'/dashboard':'/auth',replace:true})},[user,loading,navigate]);return <div className="grid min-h-dvh place-items-center bg-background text-muted-foreground" role="status" aria-label="Түр хүлээнэ үү"><LoaderCircle aria-hidden="true" className="size-6 animate-spin motion-reduce:animate-none"/></div>}
