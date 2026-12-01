import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { createQuickV2Assessment } from '@/lib/quick-v2.functions';

export function QuickStartButton({ className = '' }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createQuickV2Assessment);
  const navigate = useNavigate();
  async function start() {
    setBusy(true);
    try {
      const result = await create();
      sessionStorage.setItem(`foodbiz-quick-${result.id}`, result.token);
      await navigate({ to: '/quick/$id', params: { id: result.id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Үнэлгээ эхлүүлэхэд алдаа гарлаа.');
    } finally {
      setBusy(false);
    }
  }
  return <Button size="lg" className={`quick-primary-cta ${className}`} disabled={busy} onClick={() => void start()}>{busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}Үнэлгээгээ эхлүүлэх</Button>;
}
