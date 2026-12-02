'use client'

import { create } from 'zustand'
import { walletApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import { DEMO_BANKS, DEMO_CARD_PRODUCTS, DEMO_PAYMENT_METHODS } from '@/lib/api/demoFallback'
import type { Bank, CardProduct, PaymentMethod } from '@/lib/types'

interface WalletState {
  methods: PaymentMethod[]
  banks: Bank[]
  cardProducts: CardProduct[]
  isDemoMode: boolean
  isLoading: boolean
  loadError: string | null
  fetchWallet: () => Promise<void>
  fetchCatalog: () => Promise<void>
  addMethod: (payload: Record<string, unknown>) => Promise<PaymentMethod>
  removeMethod: (id: string) => Promise<void>
}

export const useWalletStore = create<WalletState>((set, get) => ({
  methods: [],
  loadError: null,
  banks: [],
  cardProducts: [],
  isDemoMode: false,
  isLoading: false,

  fetchWallet: async () => {
    const token = getStoredToken()
    if (!token) {
      const { isOfflineFallback } = useAuthStore.getState()
      set({
        methods: isOfflineFallback ? (get().isDemoMode ? get().methods : DEMO_PAYMENT_METHODS) : [],
        loadError: null,
        isDemoMode: isOfflineFallback,
        isLoading: false,
      })
      return
    }
    set({ isLoading: true, loadError: null })
    try {
      const methods = await walletApi.list()
      if (getStoredToken() !== token) return
      set({ methods, isDemoMode: false, isLoading: false })
    } catch {
      if (getStoredToken() === token) {
        set({ methods: [], isLoading: false, loadError: 'Your wallet could not be loaded. Try again.' })
      }
    }
  },

  fetchCatalog: async () => {
    try {
      const [banks, cardProducts] = await Promise.all([
        walletApi.banks(),
        walletApi.cardProducts(),
      ])
      set({ banks, cardProducts })
    } catch {
      set({ banks: DEMO_BANKS, cardProducts: DEMO_CARD_PRODUCTS })
    }
  },

  addMethod: async (payload) => {
    if (!useAuthStore.getState().isOfflineFallback) {
      if (!getStoredToken()) throw new Error('Sign in to save a payment method to your wallet.')
      const created = await walletApi.add(payload)
      set({ methods: [created, ...get().methods] })
      return created
    } else {
      const fallback: PaymentMethod = {
        id: `demo-${Date.now()}`,
        type: (payload.type as PaymentMethod['type']) || 'UPI',
        nickname: (payload.nickname as string) || 'New Payment Method',
        last4: (payload.last4 as string) || null,
        network: (payload.network as PaymentMethod['network']) || 'RUPAY',
        annual_spend_ytd: 0,
        reward_points_balance: Number(payload.reward_points_balance) || 0,
        is_active: true,
        created_at: new Date().toISOString(),
        bank: get().banks.find((b) => b.id === payload.bank_id) || null,
        card_product: get().cardProducts.find((c) => c.id === payload.card_product_id) || null,
      }
      set({ methods: [fallback, ...get().methods], isDemoMode: true })
      return fallback
    }
  },

  removeMethod: async (id) => {
    if (!useAuthStore.getState().isOfflineFallback) await walletApi.remove(id)
    set({ methods: get().methods.filter((m) => m.id !== id) })
  },
}))
