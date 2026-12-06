import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';

function QuickReportReady({ reportUrl }: { reportUrl?: string }) {
  const url = reportUrl?.startsWith('https://foodbizscore.com/') ? reportUrl : undefined;
  return <Html lang="mn"><Head /><Preview>Таны бизнесийн үнэлгээний тайлан бэлэн боллоо.</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#20332E' }}>
      <Container style={{ maxWidth: '560px', padding: '32px 24px' }}>
        <Text style={{ color: '#2D826E', fontWeight: 700 }}>FOOD BIZ SCORE MONGOLIA</Text>
        <Heading style={{ fontSize: '24px' }}>Таны тайлан бэлэн боллоо</Heading>
        <Text>Сайн байна уу? Та FOOD BIZ SCORE платформоор бизнесийн үнэлгээгээ амжилттай хийлгэлээ.</Text>
        <Text>Тайланд бизнесийн ерөнхий үнэлгээ, нийт оноо, зургаан ангиллын үнэлгээ, давуу тал, сайжруулах чиглэл болон хэрэгжүүлэх зөвлөмжүүд багтсан болно.</Text>
        {url && <Button href={url} style={{ backgroundColor: '#2D826E', color: '#ffffff', borderRadius: '6px', padding: '14px 22px' }}>PDF тайлангаа нээх</Button>}
        <Text>Тайлан хувийн хамгаалалттай холбоосоор нээгдэнэ. Холбоосоо бусадтай хуваалцахгүй байна уу.</Text>
        <Text>Бизнесээ илүү системтэй хөгжүүлэхэд тань амжилт хүсье.</Text>
        <Text>FOOD BIZ SCORE MONGOLIA<br />North Star Magic LLC<br />https://foodbizscore.com</Text>
      </Container>
    </Body></Html>;
}
export const template = {
  component: QuickReportReady,
  subject: 'FOOD BIZ SCORE – Таны бизнесийн үнэлгээний тайлан бэлэн боллоо',
  displayName: 'Quick Score тайлан бэлэн',
  previewData: {},
} satisfies TemplateEntry;