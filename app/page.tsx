'use client'

import { useMemo, useState } from 'react'

type PlaybookResponse = {
  riskScore: number
  riskLevel: 'low' | 'medium' | 'high'
  recoveryPlan: string[]
  email: { subject: string; body: string }
  sms: { first: string; second: string }
  callScript: string
}

export default function Home() {
  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    clientName: '',
    service: '',
    invoiceNumber: '',
    amount: '',
    dueDate: '',
    daysOverdue: 0,
    paymentLink: '',
    clientRelationshipMonths: 0,
    previousReminders: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PlaybookResponse | null>(null)
  const amountValue = useMemo(() => Number(form.amount) || 0, [form.amount])

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function generatePlaybook() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/collections-playbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: amountValue }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Could not generate playbook')
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error')
    } finally {
      setLoading(false)
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text)
  }

  const input: React.CSSProperties = { width: '100%', padding: 10, border: '1px solid var(--border)', borderRadius: 8 }
  const label: React.CSSProperties = { fontSize: 12, color: 'var(--muted)', marginBottom: 4 }

  return (
    <main style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 980, margin: '0 auto', border: '1px solid var(--border)', borderRadius: 16, background: 'var(--surface)' }}>
        <div style={{ padding: 20, borderBottom: '1px solid var(--border)' }}>
          <h1 style={{ margin: 0 }}>Invoice Recovery Copilot</h1>
          <p style={{ margin: '8px 0 0', color: 'var(--muted)' }}>Standalone app for overdue invoice recovery messaging.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 20 }}>
          {[
            ['Business Name', 'businessName'],
            ['Owner Name', 'ownerName'],
            ['Client Name', 'clientName'],
            ['Service', 'service'],
            ['Invoice Number', 'invoiceNumber'],
            ['Amount', 'amount'],
            ['Due Date', 'dueDate'],
            ['Days Overdue', 'daysOverdue'],
            ['Relationship (months)', 'clientRelationshipMonths'],
            ['Previous Reminders', 'previousReminders'],
          ].map(([title, key]) => (
            <div key={key}>
              <div style={label}>{title}</div>
              <input
                style={input}
                value={String(form[key as keyof typeof form] ?? '')}
                onChange={(e) =>
                  update(
                    key as keyof typeof form,
                    ['daysOverdue', 'clientRelationshipMonths', 'previousReminders'].includes(key)
                      ? Number(e.target.value)
                      : (e.target.value as never),
                  )
                }
              />
            </div>
          ))}
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={label}>Payment Link</div>
            <input style={input} value={form.paymentLink} onChange={(e) => update('paymentLink', e.target.value)} />
          </div>
        </div>
        <div style={{ padding: '0 20px 20px' }}>
          <button onClick={generatePlaybook} disabled={loading} style={{ padding: '10px 16px', borderRadius: 8, border: 0, color: 'white', background: 'var(--brand)' }}>
            {loading ? 'Generating...' : 'Generate Recovery Playbook'}
          </button>
          {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : null}
        </div>
        {result ? (
          <div style={{ borderTop: '1px solid var(--border)', padding: 20 }}>
            <p><strong>Risk:</strong> {result.riskScore}/100 ({result.riskLevel})</p>
            <ol>{result.recoveryPlan.map((s) => <li key={s}>{s}</li>)}</ol>
            <h3>Email</h3>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{`Subject: ${result.email.subject}\n\n${result.email.body}`}</pre>
            <button onClick={() => copyText(`Subject: ${result.email.subject}\n\n${result.email.body}`)}>Copy Email</button>
            <h3>SMS #1</h3>
            <p>{result.sms.first}</p>
            <h3>SMS #2</h3>
            <p>{result.sms.second}</p>
            <h3>Call Script</h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{result.callScript}</p>
          </div>
        ) : null}
      </div>
    </main>
  )
}
