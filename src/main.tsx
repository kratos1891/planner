import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Actualizacion from './Actualizacion'
import App from './App'
import Rescate from './Rescate'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode><Rescate><App /></Rescate><Actualizacion /></StrictMode>,
)
