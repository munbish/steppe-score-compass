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

interface EmailChangeEmailProps {
  siteName: string
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Html lang="mn" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>{siteName} имэйл хаягийн өөрчлөлтийг баталгаажуулах</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ color: '#173B35', fontSize: '16px', fontWeight: 'bold', margin: '0 0 24px' }}>FOOD BIZ SCORE</Text>
        <Heading style={h1}>Имэйл хаягийн өөрчлөлтийг баталгаажуулах</Heading>
        <Text style={text}>
          {siteName} бүртгэлийн одоогийн имэйл {' '}
          <Link href={`mailto:${oldEmail}`} style={link}>
            {oldEmail}
          </Link>{' '}
          хаягийг дараах хаягаар солих хүсэлт ирлээ: {' '}
          <Link href={`mailto:${newEmail}`} style={link}>
            {newEmail}
          </Link>
          .
        </Text>
        <Text style={text}>
          Доорх товчийг дарж өөрчлөлтийг баталгаажуулна уу:
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Өөрчлөлт баталгаажуулах
        </Button>
        <Text style={footer}>
          Та энэ өөрчлөлтийг хүсээгүй бол бүртгэлийнхээ аюулгүй байдлыг нэн даруй шалгана уу.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default EmailChangeEmail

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
