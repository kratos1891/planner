// Datos públicos del proyecto de Supabase. La clave "publishable" está hecha para ir en
// la página: lo que protege los datos son las reglas de acceso de supabase/migrations.
// Nunca pegar acá una clave "secret" o "service_role".
// Si se dejan vacíos, la app funciona sin cuenta y guarda solo en este dispositivo.
export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://afgxyxxnobldqaxcesei.supabase.co'
export const supabaseClave: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_ep9dSJsVzgsdMytBlO1_BQ_-pDtLLNu'
