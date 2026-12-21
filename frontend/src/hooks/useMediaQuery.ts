import { useSyncExternalStore } from 'react'

// true, пока экран подходит под media-запрос. Пример: const isDesktop = useMediaQuery(DESKTOP)
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}

// Та же граница, что в CSS: шапка и двухколоночные экраны — от 1024 px
export const DESKTOP = '(min-width: 1024px)'
