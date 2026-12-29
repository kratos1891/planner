/** Lo que devuelve calendario_ver() para cada vez. */
export type Vez = {
  id: string; fecha: string; titulo: string; hecha: boolean | null; tocada: string | null
  inicio: string | null // el momento exacto; nulo si no tiene hora
  minutos: number | null; enlace: string | null; notas: string | null
}

const escapar = (s: string) => s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')
const momento = (s: string | number) => new Date(s).toISOString().replace(/[-:]|\.\d+/g, '')
const dia = (f: string) => f.replace(/-/g, '')
const siguiente = (f: string) => new Date(Date.parse(`${f}T00:00Z`) + 864e5).toISOString().slice(0, 10)

/** Ningún renglón puede pasar de 75 bytes; lo que sigue va en el de abajo, después de un espacio. */
function doblar(renglon: string) {
  const partes: string[] = []
  let actual = '', bytes = 0
  for (const c of renglon) {
    const n = c.codePointAt(0)!, b = n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4
    if (bytes + b > 74) { partes.push(actual); actual = ''; bytes = 0 }
    actual += c
    bytes += b
  }
  return [...partes, actual].join('\r\n ')
}

/** El planner como un calendario al que se pueden suscribir Google, el iPhone u Outlook. */
export function escribir(veces: Vez[], ahora: Date) {
  const eventos = veces.filter(v => v.titulo && /^\d{4}-\d\d-\d\d$/.test(v.fecha)).flatMap(v => {
    const fin = v.inicio && Date.parse(v.inicio) + Math.min(1440, Math.max(1, v.minutos ?? 30)) * 60_000
    const enlace = /^https?:\/\/[^\s\u0000-\u001f]+$/.test(v.enlace ?? '') ? v.enlace : ''
    return [
      'BEGIN:VEVENT',
      `UID:${v.id.replace(/[^A-Za-z0-9-]/g, '')}-${dia(v.fecha)}@planner`,
      `DTSTAMP:${momento(v.tocada ?? ahora.getTime())}`,
      ...(v.inicio ? [`DTSTART:${momento(v.inicio)}`, `DTEND:${momento(fin as number)}`]
        : [`DTSTART;VALUE=DATE:${dia(v.fecha)}`, `DTEND;VALUE=DATE:${dia(siguiente(v.fecha))}`, 'TRANSP:TRANSPARENT']),
      `SUMMARY:${escapar(`${v.hecha ? '✓ ' : ''}${v.titulo}`)}`,
      ...(v.notas ? [`DESCRIPTION:${escapar(v.notas)}`] : []),
      ...(enlace ? [`URL:${enlace}`] : []),
      'END:VEVENT',
    ]
  })
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planner//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Planner', 'NAME:Planner',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...eventos, 'END:VCALENDAR', '',
  ].map(doblar).join('\r\n')
}
