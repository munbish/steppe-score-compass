import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <Html lang="mn" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>{siteName} платформд нэгдэх урилга</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ color: '#173B35', fontSize: '16px', fontWeight: 'bold', margin: '0 0 24px' }}>FOOD BIZ SCORE</Text>
        <Heading style={h1}>Танд урилга ирлээ</Heading>
        <Text style={text}>
          Таныг дараах платформд нэгдэхийг урьж байна: {' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          . Доорх товчийг дарж урилгыг хүлээн авч, бүртгэлээ үүсгэнэ үү.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Урилга хүлээн авах
        </Button>
        <Text style={footer}>
          Та энэ урилгыг хүлээж байгаагүй бол имэйлийг үл тоомсорлож болно.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '32px 25px', maxWidth: '560px', borderTop: '4px solid #2D826E' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#20332E',
  margin: '0 0 20px',
}
const text = {
  fontSize: '14px',
  color: '#20332E',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
const link = { color: 'inherit', textDecoration: 'underline' }
const button = {
  backgroundColor: '#2D826E',
  color: '#ffffff',
  fontSize: '14px',
  border: '1px solid #2D826E',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#66756F', margin: '30px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #ffffff !important; color: #173B35 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #ffffff !important; color: #173B35 !important; }
  [data-ogsb] .dm-btn { background-color: #ffffff !important; color: #173B35 !important; }
`
