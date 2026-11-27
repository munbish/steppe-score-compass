import {createFileRoute,useNavigate} from '@tanstack/react-router';
import {useState,type FormEvent} from 'react';
import {toast} from 'sonner';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/reset-password')({head:()=>pageHead('Шинэ нууц үг','FOOD BIZ SCORE MONGOLIA бүртгэлийн нууц үгээ шинэчилнэ.'),component:Reset});
function Reset(){const [password,setPassword]=useState('');const navigate=useNavigate();async function submit(e:FormEvent){e.preventDefault();const {error}=await supabase.auth.updateUser({password});if(error){toast.error(error.message);return}toast.success('Нууц үг шинэчлэгдлээ');navigate({to:'/dashboard'})}return <main className="auth-form-side min-h-screen"><form className="auth-form" onSubmit={submit}><h1>Шинэ нууц үг</h1><p>Дор хаяж 8 тэмдэгттэй нууц үг оруулна уу.</p><div className="field"><label htmlFor="new-password">Нууц үг</label><input id="new-password" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div><Button className="w-full">Хадгалах</Button></form></main>}
