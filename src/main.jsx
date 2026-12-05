import { lazy, StrictMode, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PlayGo } from './pages/PlayGo'
import './index.css'

const ChainGo = lazy(() => import('./pages/ChainGo').then(({ ChainGo }) => ({ default: ChainGo })))

function App() {
  const [chainMode, setChainMode] = useState(false)
  const tab = (active) => `rounded-lg px-3 py-2 text-sm font-semibold ${active ? 'bg-slate-900 text-white' : 'hover:bg-slate-200'}`
  return (
    <>
      <nav aria-label="Oyun modu" className="mx-auto flex max-w-5xl gap-2 px-4 pt-4 sm:px-6">
        <button type="button" className={tab(!chainMode)} aria-pressed={!chainMode} onClick={() => setChainMode(false)}>Yerel oyun</button>
        <button type="button" className={tab(chainMode)} aria-pressed={chainMode} onClick={() => setChainMode(true)}>Zincir ve maç akışı</button>
      </nav>
      <div hidden={chainMode}><PlayGo /></div>
      {chainMode && <Suspense fallback={<p role="status" className="mx-auto max-w-5xl p-6">Zincir ekranı yükleniyor…</p>}><ChainGo /></Suspense>}
    </>
  )
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
