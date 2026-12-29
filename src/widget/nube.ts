import { planDe, type Fila } from './lista'

export type Conexion = { nube: string; publica: string; clave: string; sitio?: string }
/** Lo que la lista tiene para decir al abrirse, o después de un dictado. */
export type Aviso = { texto: string; nueva?: string; escrito?: string }
export type Arranque = Conexion & { filas: Fila[]; aviso?: Aviso; abierta?: { id: string; fecha: string } }

export const explicar = (e: unknown) => (e as Error).message === 'anulada'
  ? 'Este widget se desconectó. Abrí el planner en Perfil, Cuenta, y creá un código nuevo.' : 'No se pudo conectar. Fijate si tenés internet y probá de nuevo.'

/** El mismo pedido, hecho por Scriptable o por la página de la lista: cada uno tiene su forma de salir a internet. */
export const conectar = (c: Conexion, enviar: (url: string, cabeceras: Record<string, string>, cuerpo: string) => Promise<{ estado: number; texto: string }>) => {
  const llamar = async (funcion: string, cuerpo: object = {}) => {
    const { estado, texto } = await enviar(`${c.nube}/rest/v1/rpc/${funcion}`, { apikey: c.publica, 'Content-Type': 'application/json' }, JSON.stringify({ p_clave: c.clave, ...cuerpo }))
    if (estado >= 300) throw new Error(estado === 401 || estado === 403 ? 'anulada' : `error ${estado}`)
    return texto ? JSON.parse(texto) : undefined
  }
  return {
    traer: async () => { const filas: Fila[] = await llamar('widget_traer'); return { filas, plan: planDe(filas) } },
    guardar: async (cambios: Fila[]) => { if (cambios.length) await llamar('widget_guardar', { p_cambios: cambios }) },
  }
}
