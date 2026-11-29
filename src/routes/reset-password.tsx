import {createFileRoute,useNavigate,Link} from '@tanstack/react-router';
import {useEffect,useState,type FormEvent} from 'react';
import {toast} from 'sonner';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/reset-password')({head:()=>pageHead('Шинэ нууц үг','Баталгаажсан сэргээх холбоосоор бүртгэлийн нууц үгээ шинэчилнэ.'),component:Reset});
function Reset(){const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [valid,setValid]=useState(false);const [checking,setChecking]=useState(true);const [busy,setBusy]=useState(false);const navigate=useNavigate();
useEffect(()=>{const hash=new URLSearchParams(window.location.hash.slice(1));if(hash.get('type')!=='recovery'){setChecking(false);return}supabase.auth.getUser().then(({data,error})=>{setValid(!error&&!!data.user);setChecking(false)})},[]);
async function submit(e:FormEvent){e.preventDefault();if(!valid||password!==confirm){toast.error('Нууц үгүүд таарахгүй байна.');return}setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error){toast.error(error.message);return}toast.success('Нууц үг шинэчлэгдлээ');await navigate({to:'/dashboard',replace:true})}
return <main className="auth-form-side min-h-screen"><form className="auth-form" onSubmit={submit}><h1>Шинэ нууц үг</h1>{checking?<p>Холбоос шалгаж байна...</p>:!valid?<><p>Сэргээх холбоос хүчингүй эсвэл хугацаа дууссан байна.</p><Button asChild variant="outline"><Link to="/auth">Шинэ холбоос авах</Link></Button></>:<><div className="field"><label htmlFor="new-password">Шинэ нууц үг</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div><div className="field"><label htmlFor="confirm-password">Нууц үг давтах</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></div><Button className="w-full" disabled={busy}>Хадгалах</Button></>}</form></main>}
