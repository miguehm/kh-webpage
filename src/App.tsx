import { Link, Route, Routes } from 'react-router-dom'

function Placeholder() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-display text-5xl leading-none">Kh</p>
      <p className="text-muted-foreground">
        Tareas y compras, sin ruido. La base está lista.
      </p>
      <Link className="text-primary underline underline-offset-4" to="/">
        Inicio
      </Link>
    </main>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="*" element={<Placeholder />} />
    </Routes>
  )
}
