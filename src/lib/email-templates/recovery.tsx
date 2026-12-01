import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({
  siteName,
  confirmationUrl,
}: RecoveryEmailProps) => (
  <Html lang="mn" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>{siteName} нууц үгээ шинэчлэх</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ color: '#173B35', fontSize: '16px', fontWeight: 'bold', margin: '0 0 24px' }}>FOOD BIZ SCORE</Text>
        <Heading style={h1}>Нууц үгээ шинэчлэх</Heading>
        <Text style={text}>
          {siteName} бүртгэлийн нууц үгийг шинэчлэх хүсэлт ирлээ. Доорх товчийг дарж шинэ нууц үг сонгоно уу.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Нууц үг шинэчлэх
        </Button>
        <Text style={footer}>
          Та нууц үг шинэчлэх хүсэлт гаргаагүй бол энэ имэйлийг үл тоомсорлож болно. Таны нууц үг өөрчлөгдөхгүй.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default RecoveryEmail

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
