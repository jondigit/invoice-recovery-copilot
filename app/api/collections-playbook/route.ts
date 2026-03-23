import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

type Input = {
  businessName: string
  ownerName: string
  clientName: string
  service: string
  invoiceNumber: string
  amount: number
  dueDate: string
  daysOverdue: number
  paymentLink: string
  clientRelationshipMonths: number
  previousReminders: number
}

type Playbook = {
  riskScore: number
  riskLevel: 'low' | 'medium' | 'high'
  recoveryPlan: string[]
  email: { subject: string; body: string }
  sms: { first: string; second: string }
  callScript: string
}

function clamp(min: number, val: number, max: number) {
  return Math.min(max, Math.max(min, val))
}

function riskFromInput(input: Input) {
  let score = 25
  score += clamp(0, input.daysOverdue * 2.8, 38)
  score += clamp(0, input.previousReminders * 8, 24)
  score += clamp(0, Math.floor(input.amount / 1000) * 4, 18)
  score -= clamp(0, Math.floor(input.clientRelationshipMonths / 12) * 6, 16)
  score = clamp(1, Math.round(score), 100)
  if (score >= 65) return { riskScore: score, riskLevel: 'high' as const }
  if (score >= 40) return { riskScore: score, riskLevel: 'medium' as const }
  return { riskScore: score, riskLevel: 'low' as const }
}

function fallbackPlaybook(input: Input): Playbook {
  const { riskScore, riskLevel } = riskFromInput(input)
  const paymentText = input.paymentLink || '[PAYMENT LINK]'
  const firmness = riskLevel === 'high' ? 'We need to close this today.' : 'Could you confirm payment timing?'
  return {
    riskScore,
    riskLevel,
    recoveryPlan: [
      `Send the email now and include a direct payment link (${paymentText}).`,
      'If unpaid after 48 hours, send SMS #1 and request a firm payment date.',
      'If still unpaid after another 72 hours, send SMS #2 and make the call.',
    ],
    email: {
      subject: `Invoice ${input.invoiceNumber || 'payment'} reminder`,
      body: `Hi ${input.clientName || 'there'},\n\nJust a friendly reminder that invoice ${input.invoiceNumber || ''} for $${
        input.amount || 0
      } is ${input.daysOverdue || 0} days overdue.\n\nYou can pay here: ${paymentText}\n\n${firmness}\n\nThank you,\n${input.ownerName || 'Accounts Team'}`.trim(),
    },
    sms: {
      first: `Hi ${input.clientName || 'there'} - quick reminder invoice ${input.invoiceNumber || ''} ($${input.amount || 0}) is outstanding. Pay: ${paymentText}`,
      second: `Hi ${input.clientName || 'there'}, we still have not received payment for invoice ${input.invoiceNumber || ''}. Please clear it today or share a date. ${paymentText}`,
    },
    callScript: `Hi ${input.clientName || 'there'}, this is ${input.ownerName || 'billing'} from ${input.businessName || 'our company'}.

I am calling about invoice ${input.invoiceNumber || ''} for $${input.amount || 0}, now ${input.daysOverdue || 0} days overdue.

Can you process payment today using ${paymentText}, or confirm an exact payment date?`,
  }
}

function asTextContent(content: Anthropic.Messages.Message['content']): string {
  return content.filter((c) => c.type === 'text').map((c) => c.text).join('\n')
}

export async function POST(req: NextRequest) {
  try {
    const input = (await req.json()) as Input
    const safeInput = {
      ...input,
      amount: Number(input.amount) || 0,
      daysOverdue: Number(input.daysOverdue) || 0,
      previousReminders: Number(input.previousReminders) || 0,
      clientRelationshipMonths: Number(input.clientRelationshipMonths) || 0,
    }
    const fallback = fallbackPlaybook(safeInput)
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json(fallback)

    const anthropic = new Anthropic({ apiKey })
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 900,
      system: 'You are an accounts receivable assistant. Return strict JSON only.',
      messages: [
        {
          role: 'user',
          content: `Return JSON:
{
  "riskScore": number (1-100),
  "riskLevel": "low" | "medium" | "high",
  "recoveryPlan": [string, string, string],
  "email": { "subject": string, "body": string },
  "sms": { "first": string, "second": string },
  "callScript": string
}
Context:
Business ${safeInput.businessName}
Owner ${safeInput.ownerName}
Client ${safeInput.clientName}
Service ${safeInput.service}
Invoice ${safeInput.invoiceNumber}
Amount $${safeInput.amount}
Due date ${safeInput.dueDate}
Days overdue ${safeInput.daysOverdue}
Previous reminders ${safeInput.previousReminders}
Relationship months ${safeInput.clientRelationshipMonths}
Payment link ${safeInput.paymentLink || '[PAYMENT LINK]'}

Rules: keep email under 140 words, both SMS under 240 chars each, no threats.`,
        },
      ],
    })

    const parsed = JSON.parse(asTextContent(response.content)) as Playbook
    return NextResponse.json({ ...fallback, ...parsed })
  } catch {
    return NextResponse.json({ error: 'Failed to generate playbook' }, { status: 500 })
  }
}
