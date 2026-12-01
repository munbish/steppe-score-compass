import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, LoaderCircle, MessageSquare, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { beginQuickPhoneVerification, checkQuickPhoneVerification, getVerifyAvailability } from '@/lib/verify-mn.functions';
import { VERIFY_POLL_INTERVAL_MS, verificationIsCurrent, verifyPhoneSchema, type VerifyPhoneProof, type VerifySession } from '@/lib/verify-mn';

export function QuickPhoneVerification({ id, token, phone, onVerified }: {
  id: string; token: string; phone: string; onVerified: (proof: VerifyPhoneProof | null) => void;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [session, setSession] = useState<(VerifySession & { ticket: string }) | null>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'verified' | 'expired' | 'error'>('idle');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const begin = useServerFn(beginQuickPhoneVerification);
  const check = useServerFn(checkQuickPhoneVerification);
  const availability = useServerFn(getVerifyAvailability);

  useEffect(() => {
    let active = true;
    void availability().then((value) => { if (active) setAvailable(value.available); }).catch(() => { if (active) setAvailable(false); });
    return () => { active = false; };
  }, [availability]);
  useEffect(() => {
    generation.current += 1;
    setSession(null); setState('idle'); setError(''); onVerified(null);
    return () => { generation.current += 1; };
  }, [phone, id, onVerified]);

  useEffect(() => {
    if (!session || state !== 'pending' || session.phone !== phone.trim()) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      if (!session || cancelled) return;
      if (Date.parse(session.expiresAt) <= Date.now()) { setState('expired'); onVerified(null); return; }
      try {
        const result = await check({ data: { id, token, phone: session.phone, ticket: session.ticket } });
        if (cancelled) return;
        if (verificationIsCurrent(result)) { setState('verified'); onVerified({ phone: session.phone, ticket: session.ticket }); return; }
        if (result.sessionStatus === 'EXPIRED') { setState('expired'); onVerified(null); return; }
      } catch (failure) {
        if (cancelled) return;
        setError(failure instanceof Error ? failure.message : 'Төлөв шалгахад алдаа гарлаа.'); setState('error'); return;
      }
      timer = setTimeout(() => void poll(), VERIFY_POLL_INTERVAL_MS);
    }
    timer = setTimeout(() => void poll(), VERIFY_POLL_INTERVAL_MS);
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [session, state, check, id, token, phone, onVerified]);

  async function start() {
    const requestGeneration = generation.current;
    setBusy(true); setError(''); onVerified(null);
    try {
      const result = await begin({ data: { id, token, phone: phone.trim() } });
      if (generation.current !== requestGeneration) return;
      setSession(result); setState('pending');
    } catch (failure) {
      if (generation.current !== requestGeneration) return;
      setError(failure instanceof Error ? failure.message : 'Баталгаажуулах хүсэлт үүсгэсэнгүй.'); setState('error');
    }
    finally { setBusy(false); }
  }

  return <div className="space-y-3" aria-label="Утас баталгаажуулах">
    {available === false && <p role="status" className="text-sm text-muted-foreground">Утас баталгаажуулах үйлчилгээ түр боломжгүй байна.</p>}
    {state === 'verified' ? <p role="status" className="flex items-center gap-2 text-sm text-primary"><CheckCircle2 className="size-4" />Утасны дугаар баталгаажлаа.</p> : <>
      <Button type="button" variant="outline" disabled={busy || available !== true || !verifyPhoneSchema.safeParse(phone).success || state === 'pending'} onClick={() => void start()}>
        {busy ? <LoaderCircle className="animate-spin" /> : <MessageSquare />} {state === 'expired' ? 'Шинэ код авах' : 'Утас баталгаажуулах'}
      </Button>
      {session && session.phone === phone.trim() && state === 'pending' && <div className="space-y-3" role="status">
        <p className="text-sm break-words">{session.displayInstruction}</p>
        <p className="text-sm text-muted-foreground">Код 5 минутын хугацаанд хүчинтэй.</p>
        <Button type="button" variant="secondary" asChild><a href={session.smsUri}><MessageSquare />Мессеж илгээх</a></Button>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Баталгаажуулалтыг хүлээж байна…</p>
      </div>}
      {state === 'expired' && <p role="status" className="text-sm text-muted-foreground">Кодын хугацаа дууслаа. Шинэ код авна уу.</p>}
      {state === 'error' && <><p role="alert" className="text-sm text-destructive">{error}</p>{session && <Button type="button" variant="ghost" onClick={() => { setError(''); setState('pending'); }}><RotateCcw />Төлөв дахин шалгах</Button>}</>}
    </>}
  </div>;
}