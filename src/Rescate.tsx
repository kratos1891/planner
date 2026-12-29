import { Component, type ReactNode } from 'react'

/** Si algo falla al dibujar, lo dice en vez de dejar la pantalla vacía. */
export default class Rescate extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError = (error: Error) => ({ error })
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-bold">Algo falló al mostrar la app</h1>
        <p className="mt-2 text-suave">Tus datos siguen guardados. Recargá y, si vuelve a pasar, mandame este texto:</p>
        <pre className="mt-4 rounded-xl border border-linea bg-panel p-3 text-sm whitespace-pre-wrap">{String(error)}</pre>
        <button onClick={() => location.reload()} className="boton-fuerte mt-5">Recargar</button>
      </main>
    )
  }
}
