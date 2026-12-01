import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { deleteInquiry, isLoggedIn, listInquiries, type ContactInquiry } from '../api'

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function InquiriesPage() {
  const loggedIn = isLoggedIn()
  const [items, setItems] = useState<ContactInquiry[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const data = await listInquiries()
        if (!cancelled) setItems(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load inquiries')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loggedIn])

  async function onDelete(id: string) {
    if (!window.confirm('Delete this inquiry?')) return
    setBusyId(id)
    setError('')
    try {
      await deleteInquiry(id)
      setItems((prev) => prev.filter((item) => item.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete inquiry')
    } finally {
      setBusyId('')
    }
  }

  if (!loggedIn) return <Navigate to="/login" replace />

  return (
    <div className="stack loose">
      {error ? <p className="error">{error}</p> : null}
      {loading ? <p className="loading-block">Loading inquiries…</p> : null}

      {!loading ? (
        <section className="panel">
          <div className="section-head">
            <div>
              <p className="eyebrow">Contact</p>
              <h2>Inquiries</h2>
              <p className="muted">
                Copies of form submissions. Emails also go to info@khachikmedia.com.
              </p>
            </div>
            <p className="stat-meta">{items.length} total</p>
          </div>

          {items.length === 0 ? (
            <p className="muted">No inquiries yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Message</th>
                    <th>Source</th>
                    <th>Email</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>{formatWhen(item.createdAt)}</td>
                      <td>{item.name}</td>
                      <td>
                        <a href={`tel:${item.phone}`}>{item.phone}</a>
                      </td>
                      <td style={{ maxWidth: 320, whiteSpace: 'pre-wrap' }}>
                        {item.message || '—'}
                      </td>
                      <td>{item.source || 'website'}</td>
                      <td>{item.emailId ? 'Sent' : 'Saved only'}</td>
                      <td>
                        <button
                          type="button"
                          className="button secondary sm"
                          disabled={busyId === item.id}
                          onClick={() => void onDelete(item.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  )
}
