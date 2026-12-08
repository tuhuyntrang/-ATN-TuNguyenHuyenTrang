'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  authApi,
  cartApi,
  clearAuthTokens,
  getAccessToken,
  setAuthTokens,
  seasonsApi,
} from '@/lib/api'
import type { CartData, Season, User } from '@/lib/types'

interface ToastItem {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
}

interface AppContextValue {
  user: User | null
  authLoading: boolean
  isStaff: boolean
  isAdmin: boolean
  cart: CartData | null
  activeSeason: Season | null
  refreshUser: () => Promise<void>
  refreshCart: () => Promise<void>
  loginWithTokens: (user: User, accessToken: string, refreshToken: string) => Promise<void>
  logout: () => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  addToCartQuick: (productId: number, quantity?: number) => Promise<boolean>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [cart, setCart] = useState<CartData | null>(null)
  const [activeSeason, setActiveSeason] = useState<Season | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  const refreshCart = useCallback(async () => {
    if (!getAccessToken()) {
      setCart(null)
      return
    }
    try {
      const res = await cartApi.get()
      setCart(res.data)
    } catch {
      // keep silent if unauthenticated
    }
  }, [])

  const refreshUser = useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      setUser(null)
      setCart(null)
      setAuthLoading(false)
      return
    }
    try {
      const res = await authApi.me()
      setUser(res.data)
      await refreshCart()
    } catch {
      clearAuthTokens()
      setUser(null)
      setCart(null)
    } finally {
      setAuthLoading(false)
    }
  }, [refreshCart])

  useEffect(() => {
    refreshUser()
    seasonsApi
      .list({ status: 'active', limit: 1 })
      .then((res) => {
        if (res.data && res.data.length > 0) {
          setActiveSeason(res.data[0])
        }
      })
      .catch(() => {})
  }, [refreshUser])

  const loginWithTokens = useCallback(
    async (loggedInUser: User, accessToken: string, refreshToken: string) => {
      setAuthTokens(accessToken, refreshToken)
      setUser(loggedInUser)
      await refreshCart()
    },
    [refreshCart]
  )

  const logout = useCallback(() => {
    clearAuthTokens()
    setUser(null)
    setCart(null)
    notify('Đã đăng xuất khỏi hệ thống', 'info')
  }, [notify])

  const addToCartQuick = useCallback(
    async (productId: number, quantity = 1) => {
      if (!getAccessToken()) {
        notify('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng', 'info')
        return false
      }
      try {
        const res = await cartApi.addItem({ product_id: productId, quantity })
        setCart(res.data)
        notify('Đã thêm sản phẩm vào giỏ hàng', 'success')
        return true
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng', 'error')
        return false
      }
    },
    [notify]
  )

  const isStaff = Boolean(user && (user.role === 'admin' || user.role === 'manager'))
  const isAdmin = Boolean(user && user.role === 'admin')

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        isStaff,
        isAdmin,
        cart,
        activeSeason,
        refreshUser,
        refreshCart,
        loginWithTokens,
        logout,
        notify,
        addToCartQuick,
      }}
    >
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-message toast-${t.tone}`} role="status">
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
