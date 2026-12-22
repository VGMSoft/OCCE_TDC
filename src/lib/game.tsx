import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import * as api from './api'
import type { Progress, School, Village } from './types'

interface GameState {
  ready: boolean
  /** Message si le chargement initial a échoué. */
  error: string
  school: School | null
  villages: Village[]
  progress: Progress
  login: (l: string, p: string) => Promise<School | null>
  logout: () => void
  setProgress: (p: Progress) => void
  /** Relit l'école et les villages après une modification de fiche. */
  refresh: () => Promise<void>
}

const Ctx = createContext<GameState | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [school, setSchool] = useState<School | null>(null)
  const [villages, setVillages] = useState<Village[]>([])
  const [progress, setProgress] = useState<Progress>(api.emptyProgress())

  useEffect(() => {
    Promise.all([api.getVillages(), api.currentSchool()]).then(async ([v, s]) => {
      setVillages(v)
      setSchool(s)
      if (s) setProgress(await api.getProgress(s.login))
      setReady(true)
    }).catch((e: Error) => setError(e.message))
  }, [])

  const login = useCallback(async (l: string, p: string) => {
    const s = await api.login(l, p)
    if (!s) return null
    setVillages(await api.getVillages())
    setSchool(s)
    setProgress(await api.getProgress(s.login))
    return s
  }, [])

  const refresh = useCallback(async () => {
    setVillages(await api.getVillages())
    setSchool(await api.currentSchool())
  }, [])

  const logout = useCallback(() => {
    api.logout()
    setSchool(null)
    setProgress(api.emptyProgress())
  }, [])

  return (
    <Ctx.Provider value={{ ready, error, school, villages, progress, login, logout, setProgress, refresh }}>
      {children}
    </Ctx.Provider>
  )
}

export function useGame() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useGame hors GameProvider')
  return c
}
