'use client'

import { create } from 'zustand'
import { walletApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import type { Bank, CardProduct, PaymentMethod } from '@/lib/types'

interface WalletState {
  methods: PaymentMethod[]
  banks: Bank[]
  cardProducts: CardProduct[]
  /** Always false: the wallet never shows fabricated payment methods. Kept for API compatibility. */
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
      set({ methods: [], loadError: null, isDemoMode: false, isLoading: false })
      return
    }
    set({ isLoading: true, loadError: null })
    try {
      const methods = await walletApi.list()
      if (getStoredToken() !== token) return
      set({ methods, isDemoMode: false, isLoading: false })
    } catch {
      const currentToken = getStoredToken()
      if (!currentToken) {
        set({ methods: [], isLoading: false, loadError: null })
      } else if (currentToken === token) {
        set({ methods: [], isLoading: false, loadError: 'Your wallet could not be loaded. Try again.' })
      }
    }
  },

  fetchCatalog: async () => {
    try {
      const [banks, cardProducts] = await Promise.all([walletApi.banks(), walletApi.cardProducts()])
      set({ banks, cardProducts })
    } catch {
      // Keep the catalog empty rather than inventing bank or card-product terms.
      set({ banks: [], cardProducts: [], loadError: 'The card catalog could not be loaded. Try again.' })
    }
  },

  // A method appears in the wallet only after the server has stored it.
  addMethod: async (payload) => {
    if (!getStoredToken()) throw new Error('Sign in to save a payment method to your wallet.')
    const created = await walletApi.add(payload)
    set({ methods: [created, ...get().methods] })
    return created
  },

  removeMethod: async (id) => {
    await walletApi.remove(id)
    set({ methods: get().methods.filter((m) => m.id !== id) })
  },
}))
