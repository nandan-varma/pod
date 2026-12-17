import { useCallback, useEffect, useState } from "react"

export type ThemeChoice = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"
export const THEME_STORAGE_KEY = "pod-theme"
const THEME_EVENT = "pod-theme-change"

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system"
}

export function readStoredTheme(): ThemeChoice {
  if (typeof window === "undefined") return "system"
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeChoice(stored) ? stored : "system"
  } catch {
    return "system"
  }
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ResolvedTheme {
  if (choice === "system") return prefersDark ? "dark" : "light"
  return choice
}

/** Inline pre-paint script: applies the stored theme before first paint to avoid a flash. */
export const themeInitScript = `(function(){try{var k="${THEME_STORAGE_KEY}";var s=localStorage.getItem(k);var d=s==="dark"||((s===null||s==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`

export function applyThemeChoice(choice: ThemeChoice): ResolvedTheme {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
  const resolved = resolveTheme(choice, prefersDark)
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice)
  } catch {
    // storage can be unavailable in private modes
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: choice }))
  return resolved
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeChoice>("system")
  const [resolved, setResolved] = useState<ResolvedTheme>("light")

  useEffect(() => {
    const sync = () => {
      const stored = readStoredTheme()
      setThemeState(stored)
      setResolved(document.documentElement.classList.contains("dark") ? "dark" : "light")
    }
    sync()
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onMedia = () => {
      if (readStoredTheme() === "system") {
        setResolved(applyThemeChoice("system"))
      }
    }
    window.addEventListener(THEME_EVENT, sync)
    window.addEventListener("storage", sync)
    media.addEventListener("change", onMedia)
    return () => {
      window.removeEventListener(THEME_EVENT, sync)
      window.removeEventListener("storage", sync)
      media.removeEventListener("change", onMedia)
    }
  }, [])

  const setTheme = useCallback((choice: ThemeChoice) => {
    setThemeState(choice)
    setResolved(applyThemeChoice(choice))
  }, [])

  return { theme, resolved, setTheme }
}
