import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PlayGo } from './pages/PlayGo'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PlayGo />
  </StrictMode>,
)
