import { useState } from 'react'

function App() {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function checkBackend() {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      const res = await fetch('/api/')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setMessage(await res.text())
    } catch (err) {
      setError(`Backend injoignable : ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main>
      <h1>hello i am frontend</h1>
      <button onClick={checkBackend} disabled={loading}>
        {loading ? 'Appel en cours...' : 'Tester le backend'}
      </button>
      {message && <p>Réponse du backend : {message}</p>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </main>
  )
}

export default App
