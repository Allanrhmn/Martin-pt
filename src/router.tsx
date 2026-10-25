import React, { createContext, useContext, useEffect, useState } from 'react'

// Simpel router i hukommelsen. Ruter er stier som "admin/kunder/c_123".
// Den virker både lokalt og inde i en artifact, hvor adresselinjen ikke kan bruges.

interface RouterValue {
  path: string
  parts: string[]
  nav: (path: string) => void
}

const Ctx = createContext<RouterValue>({ path: '', parts: [], nav: () => {} })

export function RouterProvider({ children, initial = '' }: { children: React.ReactNode; initial?: string }) {
  const [path, setPath] = useState(initial)
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])
  return <Ctx.Provider value={{ path, parts: path.split('/').filter(Boolean), nav: setPath }}>{children}</Ctx.Provider>
}

export const useRouter = () => useContext(Ctx)
