import { createFileRoute, redirect, Link, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useSession } from '@/components/session';
import { pageHead } from '@/lib/meta';
import { oauth, decideAuthorization } from '@/lib/oauth-consent';

export const Route = createFileRoute('/.lovable/oauth/consent')({
  ssr: false, staticData: { sitemap: false },
  head: () => ({ ...pageHead('Туслахтай холбох зөвшөөрөл', 'FOOD BIZ SCORE бүртгэлийн зөвшөөрөгдсөн үнэлгээг туслахтай холбох хүсэлт.'), meta: [...pageHead('Туслахтай холбох зөвшөөрөл', 'FOOD BIZ SCORE бүртгэлийн зөвшөөрөгдсөн үнэлгээг туслахтай холбох хүсэлт.').meta, { name: 'robots', content: 'noindex,nofollow' }] }),
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s['authorization_id'] === 'string' ? s['authorization_id'] : '' }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error('Холболтын хүсэлт дутуу байна. Туслахаасаа дахин холболт эхлүүлнэ үү.');
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('Нэвтрэлтийг шалгаж чадсангүй. Дахин оролдоно уу.');
    if (!data.session) throw redirect({ to: '/auth', search: { next: location.pathname + location.searchStr + location.hash } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get('authorization_id');
    if (!id) throw new Error('Холболтын хүсэлт дутуу байна.');
    const { data, error } = await oauth.getAuthorizationDetails(id);
    if (error || !data) throw new Error('Холболтын хүсэлт хүчингүй эсвэл хугацаа нь дууссан байна. Туслахаасаа дахин эхлүүлнэ үү.');
    const immediate = data.redirect_url ?? data.redirect_to;
    if (immediate && !data.client) throw redirect({ href: immediate });
    if (!data.client) throw new Error('Холбогдох туслахын мэдээлэл олдсонгүй.');
    return data;
  },
  pendingComponent: () => <main className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">Холболтыг шалгаж байна…</main>,
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return <main className="min-h-screen flex items-center justify-center bg-background p-6"><div className="max-w-md space-y-4"><h1 className="text-xl font-semibold">Туслахтай холбогдож чадсангүй</h1><p className="text-muted-foreground">{error instanceof Error?error.message:'Холболтын хүсэлт уншигдсангүй. Дахин оролдоно уу.'}</p><Button onClick={() => { reset(); void router.invalidate(); }}>Дахин оролдох</Button><Button asChild variant="outline"><Link to="/">Нүүр хуудас</Link></Button></div></main>;
  },
  component: Consent,
});
function Consent() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const { user } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = details.client?.name ?? details.client?.client_name ?? 'Туслах';
  const scopes = details.scopes ?? details.scope?.split(/\s+/).filter(Boolean) ?? [];
  const scopeLabels: Record<string, string> = { openid: 'Бүртгэлийн таних мэдээлэл', email: 'Имэйл хаяг', profile: 'Үндсэн профайл' };
  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true); setError('');
    try { window.location.assign(await decideAuthorization(authorization_id, approve)); }
    catch { setError(approve ? 'Зөвшөөрөл өгч чадсангүй. Дахин оролдоно уу.' : 'Холболтыг цуцалж чадсангүй. Дахин оролдоно уу.'); setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center bg-background px-5 py-10"><section className="w-full max-w-lg space-y-6">
    <Link to="/" className="text-primary font-semibold">FOOD BIZ SCORE</Link>
    <h1 className="text-2xl font-semibold break-words">{name}-ийг FOOD BIZ SCORE-той холбох</h1>
    <p className="text-muted-foreground">{name} таны эрхээр байгууллага болон хадгалсан үнэлгээний мэдээллийг унших боломжтой болно.</p>
    <div className="border-y border-border py-4 space-y-2 text-sm break-words"><p>Бүртгэл: {user?.email ?? 'Нэвтэрсэн хэрэглэгч'}</p><p>Буцах хаяг: {details.client?.redirect_uri ?? details.redirect_uri ?? 'Хүсэлтээр бүртгэгдсэн хаяг'}</p><Button variant="link" className="px-0" disabled={busy} onClick={async () => { const result = await supabase.auth.signOut(); if (result.error) { setError('Бүртгэлээс гарч чадсангүй. Дахин оролдоно уу.'); return; } window.location.reload(); }}>Өөр бүртгэлээр нэвтрэх</Button></div>
    {scopes.length>0&&<ul className="space-y-2 text-sm">{scopes.map(scope=><li key={scope}>{scopeLabels[scope] ?? `Нэмэлт зөвшөөрөл: ${scope}`}</li>)}</ul>}
    <ul className="list-disc pl-5 space-y-2 text-sm"><li>Хандах эрхтэй байгууллагууд</li><li>Professional үнэлгээний хадгалсан оноо, төлөв</li><li>Express үнэлгээний түүх, хадгалсан оноо</li></ul>
    <p className="text-sm text-muted-foreground">Таны одоогийн эрх, мэдээллийн хамгаалалт хэвээр үйлчилнэ. Төлбөр хийх, үнэлгээ өөрчлөх, хувийн тайлан татах эрх олгохгүй.</p>
    {error&&<p role="alert" className="text-destructive text-sm">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={()=>decide(true)}>{busy?'Түр хүлээнэ үү…':'Холбохыг зөвшөөрөх'}</Button><Button variant="outline" disabled={busy} onClick={()=>decide(false)}>Холболтыг цуцлах</Button></div>
  </section></main>;
}
