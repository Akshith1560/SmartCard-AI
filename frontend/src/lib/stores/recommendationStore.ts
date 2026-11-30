'use client'

import { create } from 'zustand'
import { recommendationsApi } from '@/lib/api/endpoints'
import { computeDemoRecommendations } from '@/lib/api/demoFallback'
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
  }) => Promise<RecommendationQueryResponse>
  clear: () => void
}

export const useRecommendationStore = create<RecommendationState>((set) => ({
  currentResult: null,
  isDemoMode: false,
  isLoading: false,
  error: null,

  runQuery: async (payload) => {
    set({ isLoading: true, error: null })
    try {
      const res = await recommendationsApi.query(payload)
      set({ currentResult: res, isDemoMode: false, isLoading: false })
      return res
    } catch {
      const demo = computeDemoRecommendations(payload.amount, payload.merchant_name)
      set({ currentResult: demo, isDemoMode: true, isLoading: false })
      return demo
    }
  },

  clear: () => set({ currentResult: null, error: null }),
}))
