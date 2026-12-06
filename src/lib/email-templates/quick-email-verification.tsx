import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
function Verification({ verificationUrl }: { verificationUrl?: string }) {
  const url = verificationUrl?.startsWith('https://foodbizscore.com/quick/') ? verificationUrl : undefined;
  return <Html lang="mn"><Head /><Preview>Тайлан илгээх имэйл хаягаа баталгаажуулна уу.</Preview><Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#20332E' }}>
    <Container style={{ padding: '32px 24px', maxWidth: '560px' }}><Text>FOOD BIZ SCORE MONGOLIA</Text><Heading>Имэйл хаягаа баталгаажуулна уу</Heading>
      <Text>Таны анх бүртгүүлсэн энэ имэйл хаяг руу Quick Score тайланг илгээхийн өмнө хаягийн эзэмшлийг баталгаажуулна уу. Холбоос 24 цаг хүчинтэй.</Text>
      {url && <Button href={url} style={{ backgroundColor: '#2D826E', color: '#ffffff', padding: '14px 22px', borderRadius: '6px' }}>Имэйл баталгаажуулах</Button>}
      <Text>Хэрэв та үнэлгээ хийгээгүй бол энэ имэйлийг үл тоомсорлоно уу.</Text><Text>FOOD BIZ SCORE MONGOLIA · North Star Magic LLC</Text>
    </Container></Body></Html>;
}
export const template = { component: Verification, subject: 'FOOD BIZ SCORE – Имэйл хаягаа баталгаажуулна уу', displayName: 'Quick Score имэйл баталгаажуулалт', previewData: {} } satisfies TemplateEntry;