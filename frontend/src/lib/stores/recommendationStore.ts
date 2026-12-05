'use client'

import { create } from 'zustand'
import { recommendationsApi } from '@/lib/api/endpoints'
import type { RecommendationQueryResponse } from '@/lib/types'

interface RecommendationState {
  currentResult: RecommendationQueryResponse | null
  isDemoMode: boolean
  isLoading: boolean
  error: string | null
  runQuery: (payload: {
    amount: number
    merchant_name?: string
    category?: string
    coupon_code?: string
    product_url?: string
  }) => Promise<void>
  clear: () => void
}

let latestRequest = 0

export const useRecommendationStore = create<RecommendationState>((set) => ({
  currentResult: null,
  isDemoMode: false,
  isLoading: false,
  error: null,

  runQuery: async (payload) => {
    const request = ++latestRequest
    set({ currentResult: null, isLoading: true, error: null })
    try {
      const res = await recommendationsApi.query(payload)
      if (request === latestRequest) set({ currentResult: res, isDemoMode: false, isLoading: false })
    } catch {
      if (request === latestRequest) {
        set({ error: 'Could not retrieve recommendations. Check your connection and sign-in, then try again.', isLoading: false })
      }
    }
  },

  clear: () => {
    latestRequest++
    set({ currentResult: null, isLoading: false, error: null })
  },
}))
