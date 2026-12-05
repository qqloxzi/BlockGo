import { useCallback, useEffect, useRef, useState } from 'react'
import { GoBoard } from '../components/GoBoard'
import { usePolling } from '../hooks/usePolling'
import { configured, connectWallet, explorer, readMatch, readMatchId, sendAction } from '../lib/goContract'
import { ChainActivity } from './ChainActivity'

const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50'
const names = { B: 'Siyah', W: 'Beyaz' }

export function ChainGo() {
  const [account, setAccount] = useState(null)
  const [selection, setSelection] = useState('')
  const [matchInput, setMatchInput] = useState('')
  const [match, setMatch] = useState(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hash, setHash] = useState(null)
  const [error, setError] = useState(null)
  const [readError, setReadError] = useState(null)
  const [revision, setRevision] = useState(0)
  const sending = useRef(false)
  const tracked = useRef(null)

  useEffect(() => {
    const provider = window.ethereum
    if (!provider) return
    let active = true
    const change = ([address]) => {
      if (active) setAccount(address ?? null)
    }
    provider.on?.('accountsChanged', change)
    if (configured) provider.request({ method: 'eth_accounts' }).then(change).catch(() => {})
    return () => {
      active = false
      provider.removeListener?.('accountsChanged', change)
    }
  }, [])

  const refresh = useCallback(async (isCurrent) => {
    let id = selection ? BigInt(selection) : account ? await readMatchId(account) : 0n
    // Read the final result even after the contract clears the active match.
    if (!id && !selection && tracked.current?.account === account) id = tracked.current.id
    const next = id || selection ? await readMatch(id) : null
    if (!isCurrent()) return
    if (!selection && next) tracked.current = { account, id }
    setMatch(next)
    setMissing(Boolean(selection && !next))
    setReadError(null)
  }, [account, selection])
  const poll = useCallback((isCurrent) => refresh(isCurrent), [refresh, revision])
  usePolling(configured, poll, setReadError)

  function openMatch(id) {
    setMatch(null)
    setMissing(false)
    setReadError(null)
    setSelection(id.toString())
    setMatchInput(id.toString())
    setRevision((value) => value + 1)
  }

  async function connect() {
    setError(null)
    try {
      setAccount(await connectWallet())
    } catch (error) {
      setError(error.shortMessage || error.message)
    }
  }

  async function transact(action, x, y) {
    if (!account || sending.current) return
    sending.current = true
    setBusy(true)
    setHash(null)
    setError(null)
    try {
      await sendAction(account, action, match, x, y, setHash)
      if (match && ['play', 'pass', 'resign'].includes(action)) openMatch(match.id)
      else setRevision((value) => value + 1)
    } catch (error) {
      setError(error.shortMessage || error.message)
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  const player = account?.toLowerCase()
  const ownColor = player && match && (player === match.black.toLowerCase() ? 'B' : player === match.white.toLowerCase() ? 'W' : null)
  const canPlay = Boolean(ownColor && match.status === 1 && match.turn === ownColor && !busy && !readError)

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">Zincirde oyna</h1>
      {!configured ? (
        <p className="mt-3 text-sm text-slate-600">Bağlantıyı etkinleştirmek için <code>VITE_GO_ADDRESS</code> ve RPC ayarlarını gir.</p>
      ) : (
        <>
          <div className="my-5 flex flex-wrap items-center gap-2">
            {account ? <span className="rounded-lg bg-slate-200 px-3 py-2 font-mono text-sm">{account.slice(0, 6)}…{account.slice(-4)}</span> : (
              <button type="button" className={button} onClick={connect}>Cüzdanı bağla</button>
            )}
            <button type="button" className={button} disabled={!account || busy} onClick={() => {
              tracked.current = null
              setSelection('')
              setMatchInput('')
              setMatch(null)
              setMissing(false)
              transact('find')
            }}>Eşleşme ara</button>
            <button type="button" className={button} disabled={!account || busy} onClick={() => transact('cancel')}>Aramayı iptal et</button>
            <form className="flex flex-wrap gap-2" onSubmit={(event) => {
              event.preventDefault()
              openMatch(BigInt(matchInput))
            }}>
              <input className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" aria-label="Maç numarası"
                placeholder="Maç no" inputMode="numeric" pattern="[0-9]+" maxLength={78} required value={matchInput} onChange={(event) => setMatchInput(event.target.value)} />
              <button className={button} type="submit">Maçı aç</button>
            </form>
          </div>
          <div role="status" className="mb-4 space-y-1 break-words text-sm">
            {busy && <p>{hash ? 'İşlem zincirde bekliyor…' : 'Cüzdan onayı bekleniyor…'}</p>}
            {hash && explorer && <a className="text-sky-800 underline" href={`${explorer.replace(/\/$/, '')}/tx/${hash}`} target="_blank" rel="noreferrer">İşlemi gezginde aç</a>}
            {missing && <p>Bu numarayla maç bulunamadı.</p>}
            {!match && !missing && !busy && <p>{selection ? 'Maç okunuyor…' : 'Eşleşme ara veya bir maç numarası aç.'}</p>}
            {(error || readError) && <p className="text-red-700">{error || readError}</p>}
          </div>
          {match && (
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_16rem]">
              <div className="aspect-square overflow-hidden rounded-xl shadow-md">
                <GoBoard board={match.board} size={match.size} interactive={canPlay} toPlay={canPlay ? match.turn : null}
                  onPointClick={(x, y) => { if (!match.board[y][x]) transact('play', x, y) }} />
              </div>
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="font-semibold">Maç #{match.id.toString()}</h2>
                <p className="mt-2 text-sm">Hamle {match.moveNumber.toString()}</p>
                <p className="mt-1 text-sm">{match.status === 1 ? `Sıra: ${names[match.turn] ?? 'Bilinmiyor'}` : (
                  match.winner ? `${names[match.winner]} kazandı` : 'Maç bitti · Berabere'
                )}</p>
                {match.status === 1 && (
                  <div className="mt-4 flex gap-2">
                    <button className={button} disabled={!canPlay} onClick={() => transact('pass')}>Pas</button>
                    <button className={button} disabled={!ownColor || busy} onClick={() => {
                      if (window.confirm('Bu maçta teslim olmak istiyor musun?')) transact('resign')
                    }}>Teslim ol</button>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
      <ChainActivity openMatch={openMatch} />
    </main>
  )
}
