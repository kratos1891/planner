import { useLayoutEffect } from 'react'
import type { Perfil } from './perfil'

export function useAspecto(p: Perfil) {
  useLayoutEffect(() => {
    const raiz = document.documentElement
    const oscuro = matchMedia('(prefers-color-scheme: dark)')
    const aplicar = () => {
      raiz.dataset.tema = p.tema === 'auto' ? (oscuro.matches ? 'noche' : 'claro') : p.tema
      raiz.dataset.fondo = p.fondo
      raiz.dataset.letra = p.letra
      raiz.dataset.tamaño = p.tamaño
      raiz.dataset.esquinas = p.esquinas
      raiz.dataset.animaciones = p.animaciones ? 'si' : 'no'
      raiz.style.setProperty('--elegido', p.acento)
      document.querySelector('meta[name=theme-color]')
        ?.setAttribute('content', getComputedStyle(raiz).getPropertyValue('--color-fondo').trim())
    }
    aplicar()
    oscuro.addEventListener('change', aplicar)
    return () => oscuro.removeEventListener('change', aplicar)
  }, [p])
}
