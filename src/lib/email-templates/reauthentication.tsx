import * as React from 'react'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="mn" dir="ltr">
    <Head />
    <Preview>Таны баталгаажуулах код</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ color: '#173B35', fontSize: '16px', fontWeight: 'bold', margin: '0 0 24px' }}>FOOD BIZ SCORE</Text>
        <Heading style={h1}>Хэн болохоо баталгаажуулах</Heading>
        <Text style={text}>Хэн болохоо баталгаажуулахын тулд доорх кодыг ашиглана уу:</Text>
        <Text style={codeStyle}>{token}</Text>
        <Text style={footer}>
          Кодын хүчинтэй хугацаа хязгаартай. Та энэ хүсэлтийг гаргаагүй бол имэйлийг үл тоомсорлож болно.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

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
const codeStyle = {
  fontFamily: 'Courier, monospace',
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#20332E',
  margin: '0 0 30px',
}
const footer = { fontSize: '12px', color: '#66756F', margin: '30px 0 0' }
