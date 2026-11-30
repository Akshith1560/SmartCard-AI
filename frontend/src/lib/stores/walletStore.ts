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
  fetchWallet: () => Promise<void>
  fetchCatalog: () => Promise<void>
  addMethod: (payload: Record<string, unknown>) => Promise<PaymentMethod>
  removeMethod: (id: string) => Promise<void>
}

export const useWalletStore = create<WalletState>((set, get) => ({
  methods: [],
  banks: [],
  cardProducts: [],
  isDemoMode: false,
  isLoading: false,

  fetchWallet: async () => {
    if (!getStoredToken()) {
      const { isOfflineFallback } = useAuthStore.getState()
      set({
        methods: isOfflineFallback ? DEMO_PAYMENT_METHODS : [],
        isDemoMode: isOfflineFallback,
        isLoading: false,
      })
      return
    }
    set({ isLoading: true })
    try {
      const methods = await walletApi.list()
      set({ methods, isDemoMode: false, isLoading: false })
    } catch {
      const { isOfflineFallback } = useAuthStore.getState()
      set({
        methods: isOfflineFallback ? DEMO_PAYMENT_METHODS : [],
        isDemoMode: isOfflineFallback,
        isLoading: false,
      })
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
    try {
      const created = await walletApi.add(payload)
      set({ methods: [created, ...get().methods] })
      return created
    } catch {
      const fallback: PaymentMethod = {
        id: `demo-${Date.now()}`,
        type: (payload.type as PaymentMethod['type']) || 'UPI',
        nickname: (payload.nickname as string) || 'New Payment Method',
        last4: (payload.last4 as string) || null,
        network: (payload.network as PaymentMethod['network']) || 'RUPAY',
        annual_spend_ytd: 0,
        reward_points_balance: 0,
        is_active: true,
        created_at: new Date().toISOString(),
        bank: get().banks.find((b) => b.id === payload.bank_id) || DEMO_BANKS[0],
        card_product: get().cardProducts.find((c) => c.id === payload.card_product_id) || null,
      }
      set({ methods: [fallback, ...get().methods], isDemoMode: true })
      return fallback
    }
  },

  removeMethod: async (id) => {
    try {
      await walletApi.remove(id)
    } catch {
      // demo fallback removal below
    }
    set({ methods: get().methods.filter((m) => m.id !== id) })
  },
}))
