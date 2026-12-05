import { useReducer } from 'react'
import { GoBoard } from '../components/GoBoard'
import { areaScore, KOMI, newMatch, updateMatch } from '../lib/goMatch'

const names = { B: 'Siyah', W: 'Beyaz' }
const number = new Intl.NumberFormat('tr-TR')
const errors = {
  occupied: 'Bu kesişim dolu.',
  suicide: 'Kendi grubunu nefessiz bırakan hamle yasak.',
  ko: 'Bu hamle daha önce oluşan bir tahta konumunu tekrar ediyor.',
}
const button = 'rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2'

export function PlayGo() {
  const [match, dispatch] = useReducer(updateMatch, 9, newMatch)
  const { board, size, turn, phase, dead, result, lastMove, passes, error } = match
  const playing = phase === 'play'
  const scoring = phase === 'score'
  const score = scoring ? areaScore(board, dead) : result
  const reset = (nextSize) => {
    if (phase !== 'finished' && (lastMove || match.history.length > 1 || passes > 0) &&
        !window.confirm('Bu maç silinsin ve yeni maç başlasın mı?')) return
    dispatch({ type: 'reset', size: nextSize })
  }
  const rings = score?.territory?.map(({ x, y, color }) => ({
    x, y, color: color === 'B' ? '#342619' : '#fff8e6', r: 0.14,
  })) ?? []
  for (const point of dead) {
    rings.push({ x: point % size, y: Math.floor(point / size), color: '#ef4444' })
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-6">
        <h1 className="text-3xl font-bold">BlockGo</h1>
        <p className="mt-2 text-sm text-slate-600">Aynı ekranda iki oyuncu · Alan skoru · {number.format(KOMI)} komi</p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="aspect-square overflow-hidden rounded-xl shadow-md">
          <GoBoard
            size={size} board={board} lastMove={lastMove} rings={rings}
            interactive={phase !== 'finished'} toPlay={playing ? turn : null}
            onPointClick={(x, y) => dispatch({ type: 'point', x, y })}
          />
        </div>
        <section className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label htmlFor="go-match-size" className="text-sm font-medium">Tahta</label>
            <select id="go-match-size" className={button} value={size} onChange={(event) => reset(Number(event.target.value))}>
              {[9, 13, 19].map((value) => <option key={value} value={value}>{value}×{value}</option>)}
            </select>
            <button type="button" className={button} onClick={() => reset(size)}>Yeni maç</button>
          </div>
          <div role="status" className="space-y-2">
            <h2 className="text-xl font-semibold">
              {playing ? `Sıra ${names[turn]} oyuncuda` : scoring ? 'Skor sayımı' : `${names[result.winner]} kazandı`}
            </h2>
            {playing && passes === 1 && <p className="text-sm">Bir pas verildi. Sıradaki pas skor sayımını başlatır.</p>}
            {playing && error && <p className="text-sm text-red-700">{errors[error]}</p>}
            {scoring && <p className="text-sm">Ölü grupları işaretlemek veya işareti kaldırmak için taşlarına tıklayın. Kırmızı halkalar ölü taşları gösterir.</p>}
            {result?.resigned && <p className="text-sm">{names[turn]} teslim oldu.</p>}
            {score && !score.resigned && (
              <p className="text-sm tabular-nums">Siyah {number.format(score.B)} · Beyaz {number.format(score.W)}</p>
            )}
          </div>
          {playing && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => dispatch({ type: 'pass' })}>Pas</button>
              <button type="button" className={button} onClick={() => {
                if (window.confirm(`${names[turn]} teslim olsun mu?`)) dispatch({ type: 'resign' })
              }}>Teslim ol</button>
            </div>
          )}
          {scoring && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => dispatch({ type: 'confirm' })}>Skoru onayla</button>
              <button type="button" className={button} onClick={() => dispatch({ type: 'resume' })}>Oyuna devam et</button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
