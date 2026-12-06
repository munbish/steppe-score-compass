import { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, Mail, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { verifyQuickOriginalEmail } from '@/lib/quick-email.functions';
import { pageHead } from '@/lib/meta';
export const Route = createFileRoute('/quick/$id/email')({ staticData: { sitemap: false },
  head: () => pageHead('Quick Score имэйл баталгаажуулалт', 'Таны анх бүртгүүлсэн имэйл хаягийн эзэмшлийг баталгаажуулна.', { noindex: true }), component: Page,
});
function Page() {
  const { id } = Route.useParams();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const confirm = useServerFn(verifyQuickOriginalEmail);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get('verify') ?? '');
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  async function verify() {
    setBusy(true); setError('');
    try { await confirm({ data: { id, token } }); setVerified(true); }
    catch { setError('Холбоос хүчингүй, хугацаа дууссан эсвэл тайлан илгээх үйлчилгээнд түр алдаа гарлаа.'); }
    finally { setBusy(false); }
  }
  return <main className="quick-state"><Mail /><h1>{verified ? 'Имэйл хаяг баталгаажлаа' : 'Имэйл хаягаа баталгаажуулна уу'}</h1>
    <p>{verified ? 'Төлбөр баталгаажиж, PDF бэлэн болсны дараа тайланг таны анх бүртгүүлсэн энэ хаяг руу илгээнэ.' : 'Тайланг анх бүртгүүлсэн хаяг руу аюулгүй илгээхийн тулд баталгаажуулна уу.'}</p>
    {error && <p role="alert">{error}</p>}
    {verified ? <CheckCircle2 /> : <Button disabled={busy || !token} onClick={() => void verify()}>{busy ? <LoaderCircle className="animate-spin" /> : <Mail />}Имэйл баталгаажуулах</Button>}
  </main>;
}