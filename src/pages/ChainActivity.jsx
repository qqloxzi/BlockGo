import { useCallback, useRef, useState } from 'react'
import { usePolling } from '../hooks/usePolling'
import { configured, deploymentBlock, explorer, latestBlock, readActivity } from '../lib/goContract'

const series = [
  { type: 'MovePlayed', label: 'Hamle', fill: 'bg-emerald-600' },
  { type: 'MatchCreated', label: 'Yeni maç', fill: 'bg-sky-600' },
  { type: 'MatchEnded', label: 'Biten maç', fill: 'bg-violet-600' },
  { type: 'Passed', label: 'Pas', fill: 'bg-amber-500' },
]

const bucketSize = 50n
const bucketCount = 12
const bucketStart = (block) => block - block % bucketSize
const max = (a, b) => a > b ? a : b

export function ChainActivity({ openMatch }) {
  const cache = useRef(null)
  const [snapshot, setSnapshot] = useState(null)
  const [error, setError] = useState(null)

  const poll = useCallback(async (isCurrent) => {
    const head = await latestBlock()
    const start = max(deploymentBlock, bucketStart(head) - bucketSize * BigInt(bucketCount - 1))
    const previous = cache.current
    const rewind = previous && previous.head > 16n ? previous.head - 16n : 0n
    const from = previous ? max(start, rewind < head ? rewind : head) : start
    const requests = []
    for (let block = from; block <= head; block += 100n) {
      requests.push(readActivity(block, block + 99n < head ? block + 99n : head))
    }
    const fresh = (await Promise.all(requests)).flat()
    if (!isCurrent()) return
    const retained = previous?.events.filter((event) => event.block >= start && event.block < from) ?? []
    const events = [...new Map([...retained, ...fresh].map((event) => [event.id, event])).values()]
    cache.current = { head, events }
    setSnapshot(cache.current)
    setError(null)
  }, [])
  usePolling(configured, poll, setError)

  const events = snapshot?.events ?? []
  const firstBucket = snapshot ? bucketStart(snapshot.head) - bucketSize * BigInt(bucketCount - 1) : 0n
  const buckets = Array.from({ length: bucketCount }, (_, index) => ({
    start: firstBucket + BigInt(index) * bucketSize,
    counts: series.map(() => 0),
  }))
  for (const event of events) {
    const bucket = buckets[Number((bucketStart(event.block) - firstBucket) / bucketSize)]
    const index = series.findIndex(({ type }) => type === event.type)
    if (bucket && index >= 0) bucket.counts[index]++
  }
  const peak = Math.max(1, ...buckets.map(({ counts }) => counts.reduce((a, b) => a + b, 0)))
  const recent = [...events].reverse().slice(0, 20)

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-xl font-semibold">Zincir akışı</h2>
      {!configured && <p className="mt-3 text-sm text-slate-600">Grafiği açmak için BlockGo kontrat adresini yapılandır.</p>}
      {configured && !snapshot && !error && <p role="status" className="mt-3 text-sm">Zincir olayları okunuyor…</p>}
      {error && <p role="alert" className="mt-3 break-words text-sm text-red-700">{error}</p>}
      {snapshot && (
        <>
          <p className="mt-1 text-sm text-slate-600">Blok #{snapshot.head.toString()} · Her sütun 50 blok</p>
          <ul className="mt-4 flex flex-wrap gap-4 text-sm">
            {series.map(({ type, label, fill }) => (
              <li key={type} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${fill}`} />
                {label}
              </li>
            ))}
          </ul>
          <div className="mt-3 grid h-40 grid-cols-12 gap-1 border-b border-slate-300 bg-slate-50 px-1 sm:gap-2">
            {buckets.map(({ start, counts }) => {
              const description = `Blok ${start < 0n ? 0n : start}–${start + bucketSize - 1n}: ${counts.map((count, i) => `${series[i].label} ${count}`).join(', ')}`
              return (
                <div key={start.toString()} tabIndex={0} aria-label={description} title={description} className="flex flex-col-reverse focus-visible:outline focus-visible:outline-sky-600">
                  {counts.map((count, i) => (
                    <div key={series[i].type} className={series[i].fill} style={{ height: `${100 * count / peak}%` }} />
                  ))}
                </div>
              )
            })}
          </div>
          <h3 className="mb-2 mt-6 font-semibold">Son işlemler</h3>
          {recent.length === 0 && <p className="text-sm text-slate-600">Bu blok aralığında maç olayı yok.</p>}
          <ul className="divide-y divide-slate-100">
            {recent.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm">
                <button type="button" className="font-semibold text-sky-800 hover:underline" onClick={() => openMatch(event.matchId)}>
                  Maç #{event.matchId.toString()}
                </button>
                <span>{series.find(({ type }) => type === event.type)?.label}{event.type === 'MovePlayed' && ` · ${Number(event.x) + 1}, ${Number(event.y) + 1}`}</span>
                {explorer ? <a className="text-sky-800 hover:underline" href={`${explorer.replace(/\/$/, '')}/tx/${event.hash}`} target="_blank" rel="noreferrer">Blok #{event.block.toString()}</a> : <span>Blok #{event.block.toString()}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
