import { useEffect, useState } from 'react'
import { observeAuthState } from '../services/authService.js'

export function useAuth() {
  const [user, setUser] = useState(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = observeAuthState((firebaseUser) => {
      setUser(firebaseUser)
      setIsAuthLoading(false)
    })

    return unsubscribe
  }, [])

  return {
    isAuthLoading,
    user,
  }
}
