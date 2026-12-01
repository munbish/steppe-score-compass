import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import type { QuickV2Receipt } from '@/lib/quick-v2';

/** Lottery and receipt QR live only in this page's memory; they are never stored. */
export function QuickReceipt({ receipt, ddtd, status }: { receipt: QuickV2Receipt | null; ddtd: string | null | undefined; status: string | null | undefined }) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    setQr('');
    if (!receipt?.qrData) return;
    let active = true;
    void import('qrcode').then((QRCode) => QRCode.toDataURL(receipt.qrData ?? '', { width: 220, margin: 1 })).then((url) => { if (active) setQr(url); }).catch(() => undefined);
    return () => { active = false; };
  }, [receipt?.qrData]);
  const number = receipt?.ddtd ?? ddtd;
  return <section className="quick-receipt" aria-labelledby="quick-receipt-title">
    <h2 id="quick-receipt-title"><Receipt />Төлбөрийн баримт</h2>
    {number ? <>
      <p>ДДТД: <b className="break-all">{number}</b></p>
      {receipt?.lottery && <p>Сугалааны дугаар: <b>{receipt.lottery}</b></p>}
      {qr && <img src={qr} alt="eBarimt баримтын QR" width={220} height={220} />}
      {receipt ? <p className="text-muted-foreground">Сугалааны дугаар, QR-ийг зөвхөн одоо харуулж байна. Хадгалж авна уу.</p> : <p className="text-muted-foreground">Баримт гарсан. Сугалааны дугаарыг анх харуулсан тул дахин харуулахгүй.</p>}
    </> : <p className="text-muted-foreground">{status === 'INSUFFICIENT_BALANCE' || status === 'FAILED' ? 'Баримт гаргахад саатал гарлаа. Бид шалгаж байна. Таны тайлан хэвийн нээгдэнэ.' : 'Баримт бэлтгэж байна…'}</p>}
  </section>;
}
