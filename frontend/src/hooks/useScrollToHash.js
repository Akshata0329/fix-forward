import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Scrolls to the matching element when a route includes a URL hash (e.g. /#about),
 * or scrolls to top on standard route transitions.
 */
export function useScrollToHash() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname, hash])
}
