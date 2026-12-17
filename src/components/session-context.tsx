import { createContext, type ReactNode, useContext } from "react"

export interface Viewer {
  id: string
  name: string
  email: string
  isUploader: boolean
}

const SessionContext = createContext<Viewer | null>(null)

export function SessionProvider({
  viewer,
  children,
}: {
  viewer: Viewer | null
  children: ReactNode
}) {
  return <SessionContext.Provider value={viewer}>{children}</SessionContext.Provider>
}

export function useViewer(): Viewer | null {
  return useContext(SessionContext)
}
