import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Actualizacion from './Actualizacion'
import App from './App'
import Rescate from './Rescate'
import './index.css'

// Dentro de otra página, un marco invisible podría robar toques. GitHub Pages no permite prohibirlo, así que ahí no se dibuja.
if (window.top !== window) document.body.textContent = 'Abrí el planner en su propia pestaña.'
else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode><Rescate><App /></Rescate><Actualizacion /></StrictMode>,
  )
}
