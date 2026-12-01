import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, CheckCircle2, Copy, LoaderCircle, MessageSquare, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { beginQuickPhoneVerification, checkQuickPhoneVerification, getVerifyAvailability } from '@/lib/verify-mn.functions';
import { VERIFY_POLL_INTERVAL_MS, verificationIsCurrent, verifyPhoneSchema, type VerifySession } from '@/lib/verify-mn';

type Session = VerifySession & { ticket: string };

function formatRemaining(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Phone confirmation shown once all fifteen questions are answered. The user sends the SMS themselves; no OTP is typed. */
export function QuickPhoneGate({ id, token, onVerified, onBack }: { id: string; token: string; onVerified: () => void; onBack?: () => void }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [phone, setPhone] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'verified' | 'expired'>('idle');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [desktop, setDesktop] = useState(false);
  const [qr, setQr] = useState('');
  const inFlight = useRef(false);
  const begin = useServerFn(beginQuickPhoneVerification);
  const check = useServerFn(checkQuickPhoneVerification);
  const availability = useServerFn(getVerifyAvailability);

  useEffect(() => {
    let active = true;
    void availability().then((v) => { if (active) setAvailable(v.available); }).catch(() => { if (active) setAvailable(false); });
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    setDesktop(media.matches);
    const listener = (event: MediaQueryListEvent) => setDesktop(event.matches);
    media.addEventListener('change', listener);
    return () => { active = false; media.removeEventListener('change', listener); };
  }, [availability]);

  const remaining = session ? Date.parse(session.expiresAt) - now : 0;

  useEffect(() => {
    if (state !== 'pending') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state]);
  useEffect(() => { if (state === 'pending' && session && remaining <= 0) setState('expired'); }, [remaining, session, state]);

  useEffect(() => {
    setQr('');
    if (!session || !desktop) return;
    let active = true;
    void import('qrcode').then((QRCode) => QRCode.toDataURL(`SMSTO:${session.shortcode}:${session.text}`, { width: 220, margin: 1 })).then((url) => { if (active) setQr(url); }).catch(() => undefined);
    return () => { active = false; };
  }, [session, desktop]);

  async function runCheck(manual: boolean) {
    if (!session || inFlight.current) return;
    inFlight.current = true; if (manual) setChecking(true);
    try {
      const result = await check({ data: { id, token, phone: session.phone, ticket: session.ticket } });
      if (verificationIsCurrent(result)) { setState('verified'); onVerified(); }
      else if (result.sessionStatus === 'EXPIRED') setState('expired');
      else if (manual) toast.info('Мессеж хараахан ирээгүй байна.');
    } catch (failure) {
      if (manual) toast.error(failure instanceof Error ? failure.message : 'Төлөв шалгахад алдаа гарлаа.');
    } finally { inFlight.current = false; if (manual) setChecking(false); }
  }

  useEffect(() => {
    if (state !== 'pending' || !session) return;
    const timer = setInterval(() => void runCheck(false), VERIFY_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, session]);

  async function start(event?: FormEvent) {
    event?.preventDefault();
    const parsed = verifyPhoneSchema.safeParse(phone);
    if (!parsed.success) { setError('Утасны дугаараа 8 оронтой оруулна уу.'); return; }
    setBusy(true); setError('');
    try {
      const result = await begin({ data: { id, token, phone: parsed.data } });
      setSession(result); setNow(Date.now()); setState('pending');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Баталгаажуулах хүсэлт үүсгэсэнгүй.'); }
    finally { setBusy(false); }
  }
  function restart() { setSession(null); setState('idle'); setError(''); }
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); toast.success(`${label} хуулагдлаа.`); } catch { toast.error('Хуулж чадсангүй.'); }
  }

  return <main className="quick-contact-page">
    {onBack && <button type="button" className="quick-back-link" onClick={onBack}><ArrowLeft />15 дахь асуулт руу буцах</button>}
    <section className="quick-contact-heading"><span className="quick-kicker"><CheckCircle2 />Асуултууд дууслаа</span><h1>Үргэлжлүүлэхийн тулд<br />утасны дугаараа баталгаажуулна уу</h1><p>Та өөрийн утаснаас нэг SMS илгээж дугаараа баталгаажуулна. Код бичих шаардлагагүй.</p></section>
    <div className="quick-contact-form">
      {available === false && <p role="alert" className="text-sm text-destructive">Утас баталгаажуулах үйлчилгээ түр боломжгүй байна. Түр хүлээгээд дахин оролдоно уу.</p>}
      {state === 'verified' ? <p role="status" className="flex items-center gap-2 text-primary"><CheckCircle2 />Утасны дугаар баталгаажлаа. Асуултууд руу шилжиж байна…</p>
      : !session ? <form onSubmit={(e) => void start(e)} className="space-y-4">
          <div className="field"><label htmlFor="gate-phone">Утасны дугаар</label><input id="gate-phone" type="tel" inputMode="numeric" autoComplete="tel" maxLength={8} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} /></div>
          <p className="quick-sms-note">Мессеж илгээхэд үүрэн оператор 150₮ суутгана.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button size="lg" className="quick-next" disabled={busy || available !== true}>{busy ? <LoaderCircle className="animate-spin" /> : <MessageSquare />}Үргэлжлүүлэх</Button>
        </form>
      : <div className="space-y-4">
          <p className="quick-sms-note">Мессеж илгээхэд үүрэн оператор 150₮ суутгана.</p>
          <table className="quick-sms-table"><tbody>
            <tr><th scope="row">Илгээх дугаар</th><td><strong>{session.phone}</strong></td><td /></tr>
            <tr><th scope="row">Хүлээн авагч</th><td><strong>{session.shortcode}</strong></td><td>{!desktop && <Button type="button" size="sm" variant="outline" aria-label="Хүлээн авагчийг хуулах" onClick={() => void copy(session.shortcode, 'Хүлээн авагч')}><Copy /></Button>}</td></tr>
            <tr><th scope="row">Мессеж</th><td><strong>{session.text}</strong></td><td>{!desktop && <Button type="button" size="sm" variant="outline" aria-label="Мессежийг хуулах" onClick={() => void copy(session.text, 'Мессеж')}><Copy /></Button>}</td></tr>
          </tbody></table>
          <p className="text-sm text-muted-foreground">2 SIM-тэй бол <b>{session.phone}</b> дугаартай SIM-ээс илгээнэ үү.</p>
          {state === 'pending' && <>
            {desktop ? <div className="quick-sms-qr">{qr ? <img src={qr} alt={`SMSTO:${session.shortcode}:${session.text}`} /> : <LoaderCircle className="animate-spin" />}<p>Утасныхаа камераар уншуулж мессежээ илгээнэ үү.</p></div>
              : <Button size="lg" className="quick-next" asChild><a href={session.smsUri}><MessageSquare />Мессеж бичих апп нээх</a></Button>}
            <div className="quick-sms-status" role="status"><span><LoaderCircle className="size-4 animate-spin" />Хүлээж байна · <b>{formatRemaining(remaining)}</b></span><Button type="button" variant="outline" disabled={checking} onClick={() => void runCheck(true)}>{checking ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}Шалгах</Button></div>
          </>}
          {state === 'expired' && <div className="space-y-3"><p role="status" className="text-sm text-muted-foreground">Хугацаа дууслаа.</p><Button type="button" size="lg" className="quick-next" onClick={restart}><RotateCcw />Дахин эхлэх</Button></div>}
        </div>}
    </div>
  </main>;
}
