import { apiRequest } from './client'
import type {
  Bank,
  CardProduct,
  DashboardAnalytics,
  EMIComparisonResponse,
  InnovationProposal,
  Merchant,
  MerchantCategory,
  NotificationItem,
  Offer,
  PaginatedResponse,
  PaymentMethod,
  RecommendationQueryResponse,
  User,
} from '@/lib/types'

export const authApi = {
  register: (body: Record<string, unknown>) =>
    apiRequest<{ access_token: string; refresh_token: string; expires_in: number }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (email: string, password: string) =>
    apiRequest<{ access_token: string; refresh_token: string; expires_in: number }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => apiRequest<User>('/auth/me'),
  updateMe: (body: Record<string, unknown>) =>
    apiRequest<User>('/auth/me', { method: 'PUT', body: JSON.stringify(body) }),
  exportData: () => apiRequest<Record<string, unknown>>('/auth/me/export'),
  deleteMe: () => apiRequest<void>('/auth/me', { method: 'DELETE' }),
}

export const walletApi = {
  list: () => apiRequest<PaymentMethod[]>('/payment-methods'),
  add: (body: Record<string, unknown>) =>
    apiRequest<PaymentMethod>('/payment-methods', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Record<string, unknown>) =>
    apiRequest<PaymentMethod>(`/payment-methods/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) =>
    apiRequest<void>(`/payment-methods/${id}`, { method: 'DELETE' }),
  banks: () => apiRequest<Bank[]>('/banks'),
  cardProducts: (bankId?: string) =>
    apiRequest<CardProduct[]>(bankId ? `/card-products?bank_id=${bankId}` : '/card-products'),
  merchants: (search?: string) =>
    apiRequest<Merchant[]>(search ? `/merchants?search=${encodeURIComponent(search)}` : '/merchants'),
  categories: () => apiRequest<MerchantCategory[]>('/merchant-categories'),
}

export const recommendationsApi = {
  query: (body: Record<string, unknown>) =>
    apiRequest<RecommendationQueryResponse>('/recommendations/query', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  byId: (id: string) => apiRequest<RecommendationQueryResponse>(`/recommendations/${id}`),
  history: () => apiRequest<{ items: Record<string, unknown>[]; total: number }>('/recommendations/history'),
  compareEmi: async (body: Record<string, unknown>) => {
    const result = await apiRequest<EMIComparisonResponse>('/recommendations/emi-compare', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    // FastAPI serializes Decimal fields as strings. Normalize before arithmetic.
    for (const key of [
      'purchase_amount', 'monthly_emi', 'total_payment', 'total_interest', 'processing_fee',
      'gst_on_processing_fee', 'total_emi_cost', 'full_payment_net_cost', 'emi_additional_cost',
    ] as const) {
      const raw: unknown = result[key]
      if ((typeof raw !== 'number' && typeof raw !== 'string') || String(raw).trim() === '' || !Number.isFinite(Number(raw))) {
        throw new Error('Incomplete EMI comparison')
      }
      result[key] = Number(raw)
    }
    return result
  },
}

export const offersApi = {
  list: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v))
    })
    return apiRequest<PaginatedResponse<Offer>>(`/offers?${qs.toString()}`)
  },
  detail: (id: string) => apiRequest<Offer>(`/offers/${id}`),
  submit: (body: Record<string, unknown>) =>
    apiRequest<Offer>('/offers/submit', { method: 'POST', body: JSON.stringify(body) }),
}

export const rewardsApi = {
  overview: () => apiRequest<Record<string, unknown>>('/rewards/overview'),
}

export const analyticsApi = {
  dashboard: () => apiRequest<DashboardAnalytics>('/analytics/dashboard'),
  byCategory: (months = 6) => apiRequest<{ items: Record<string, unknown>[] }>(`/analytics/spending-by-category?months=${months}`),
  breakdown: () => apiRequest<Record<string, unknown>>('/analytics/payment-method-breakdown'),
  missedSavings: () => apiRequest<Record<string, unknown>>('/analytics/missed-savings'),
  logTransaction: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/analytics/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}

export const notificationsApi = {
  list: () => apiRequest<NotificationItem[]>('/notifications'),
  markRead: (id: string) => apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllRead: () => apiRequest<void>('/notifications/mark-all-read', { method: 'POST' }),
  remove: (id: string) => apiRequest<void>(`/notifications/${id}`, { method: 'DELETE' }),
}

export const assistantApi = {
  capabilities: () => apiRequest<{ connected_ai_configured: boolean; shopping_search_configured: boolean; public_reference_available: boolean }>('/assistant/capabilities'),
  chat: (message: string, conversation_history: { role: string; content: string }[] = [], allow_public_lookup = false, use_connected_ai = false) =>
    apiRequest<{
      reply: string
      intent?: string
      recommendation_query_id?: string
      recommendations?: RecommendationQueryResponse['recommendations']
      knowledge?: { mode: string; retrieved_at: string; sources: { title: string; url: string; kind: string; verified_at?: string | null; retrieved_at?: string | null }[] }
    }>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversation_history, allow_public_lookup, use_connected_ai }),
    }),
}

export const educationApi = {
  guides: () => apiRequest<{ articles: Record<string, unknown>[]; glossary: Record<string, string>[] }>('/education/guides'),
}

export const innovationApi = {
  list: () => apiRequest<InnovationProposal[]>('/innovation/proposals'),
  upvote: (id: string) =>
    apiRequest<InnovationProposal>(`/innovation/proposals/${id}/upvote`, { method: 'POST' }),
  unvote: (id: string) =>
    apiRequest<InnovationProposal>(`/innovation/proposals/${id}/upvote`, { method: 'DELETE' }),
}

export const adminApi = {
  stats: () => apiRequest<Record<string, number>>('/admin/analytics'),
  offers: () => apiRequest<Offer[]>('/admin/offers'),
  createOffer: (body: Record<string, unknown>) =>
    apiRequest<Offer>('/admin/offers', { method: 'POST', body: JSON.stringify(body) }),
  verifyOffer: (id: string, verification_status: string) =>
    apiRequest<Offer>(`/admin/offers/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ verification_status }),
    }),
  deleteOffer: (id: string) => apiRequest<void>(`/admin/offers/${id}`, { method: 'DELETE' }),
  expireSweep: () => apiRequest<{ expired_marked: number }>('/admin/offers/expire-sweep', { method: 'POST' }),
  auditLogs: () => apiRequest<Record<string, unknown>[]>('/admin/audit-logs'),
}

/* ---------- Features 71–104 Intelligence Suites ---------- */

export const paymentIntelApi = {
  checkoutAnalyze: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/payment/checkout-analyze', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  acceptancePredict: (merchant_name: string) =>
    apiRequest<Record<string, unknown>>('/intelligence/payment/acceptance-predict', {
      method: 'POST',
      body: JSON.stringify({ merchant_name }),
    }),
  failureRecovery: (body: Record<string, unknown>, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>('/intelligence/payment/failure-recovery', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
    }),
  currencyTrap: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/payment/currency-trap', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}

export const financialIntelApi = {
  breakEven: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/financial/break-even', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  devaluationAndChanges: () => apiRequest<Record<string, unknown>>('/intelligence/financial/devaluation-and-changes'),
  compatibilityMatrix: () => apiRequest<Record<string, unknown>>('/intelligence/financial/compatibility-matrix'),
  costTimeline: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/financial/cost-timeline', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  opportunityCalendar: () => apiRequest<Record<string, unknown>>('/intelligence/financial/opportunity-calendar'),
  smallPurchase: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/financial/small-purchase', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  hiddenCosts: () => apiRequest<Record<string, unknown>>('/intelligence/financial/hidden-costs'),
  forecast: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/financial/forecast', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  efficiencyReport: () => apiRequest<Record<string, unknown>>('/intelligence/financial/efficiency-report'),
}

export const shoppingIntelApi = {
  checkoutSimulate: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/shopping/checkout-simulate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  receiptReconcile: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/shopping/receipt-reconcile', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  refundImpact: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/intelligence/shopping/refund-impact', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  loyaltyOverlaps: () => apiRequest<Record<string, unknown>>('/intelligence/shopping/loyalty-overlaps'),
}

export const trustApi = {
  offerAuthenticity: () => apiRequest<Record<string, unknown>>('/trust/offer-authenticity'),
  termsTranslate: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/trust/terms-translate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  savingsProof: (queryId?: string) =>
    apiRequest<Record<string, unknown>>(queryId ? `/trust/savings-proof?query_id=${queryId}` : '/trust/savings-proof'),
  disputePrepare: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/trust/dispute-prepare', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  privacyFootprint: () => apiRequest<Record<string, unknown>>('/trust/privacy-footprint'),
  biasAudit: () => apiRequest<Record<string, unknown>>('/trust/bias-audit'),
}

export const ecosystemApi = {
  getPassport: () => apiRequest<Record<string, unknown>>('/ecosystem/passport'),
  updatePassport: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/ecosystem/passport', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  marketplace: (category?: string) =>
    apiRequest<Record<string, unknown>>(category ? `/ecosystem/marketplace?category=${encodeURIComponent(category)}` : '/ecosystem/marketplace'),
  paymentGraph: () => apiRequest<Record<string, unknown>>('/ecosystem/payment-graph'),
  listGrants: () => apiRequest<Record<string, unknown>[]>('/ecosystem/api-grants'),
  createGrant: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/ecosystem/api-grants', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  revokeGrant: (id: string) =>
    apiRequest<void>(`/ecosystem/api-grants/${id}`, { method: 'DELETE' }),
  globalTranslator: (query?: string) =>
    apiRequest<Record<string, unknown>>(query ? `/ecosystem/global-translator?query=${encodeURIComponent(query)}` : '/ecosystem/global-translator'),
}

/* ---------- Features 105–134 Next-Generation Intelligence ---------- */

export const nextgenApi = {
  decodeTransaction: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/transactions/decode', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  parseInvoice: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/transactions/invoice-parse', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  transactionPatterns: () => apiRequest<Record<string, unknown>>('/nextgen/transactions/patterns'),
  merchantCrossCheck: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/safety/merchant-crosscheck', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listVault: (search?: string, recordType?: string) => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (recordType) p.set('record_type', recordType)
    const qs = p.toString()
    return apiRequest<Record<string, unknown>[]>(qs ? `/nextgen/vault?${qs}` : '/nextgen/vault')
  },
  createVaultItem: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/vault', { method: 'POST', body: JSON.stringify(body) }),
  deleteVaultItem: (id: string) => apiRequest<void>(`/nextgen/vault/${id}`, { method: 'DELETE' }),
  verifyQr: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/safety/qr-verify', { method: 'POST', body: JSON.stringify(body) }),
  explainPaymentRequest: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/safety/payment-request-explain', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  duplicateCharges: () => apiRequest<Record<string, unknown>>('/nextgen/safety/duplicate-charges'),
  networkHealth: () => apiRequest<Record<string, unknown>>('/nextgen/safety/network-health'),
  reconcileStatus: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/safety/status-reconcile', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listMandates: () => apiRequest<Record<string, unknown>[]>('/nextgen/mandates'),
  createMandate: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/mandates', { method: 'POST', body: JSON.stringify(body) }),
  updateMandateStatus: (id: string, status: string) =>
    apiRequest<Record<string, unknown>>(`/nextgen/mandates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  scamEducation: () => apiRequest<Record<string, unknown>>('/nextgen/safety/scam-education'),
  evaluateScamQuiz: (scenario_id: string, selected_index: number) =>
    apiRequest<Record<string, unknown>>('/nextgen/safety/scam-education/quiz', {
      method: 'POST',
      body: JSON.stringify({ scenario_id, selected_index }),
    }),

  compareUnitPrices: (items: Record<string, unknown>[], signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>('/nextgen/price/unit-compare', {
      method: 'POST',
      body: JSON.stringify({ items }),
      signal,
      retryOnColdStart: true,
    }),
  promoAuthenticity: (body: Record<string, unknown>, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>('/nextgen/price/promo-authenticity', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
      retryOnColdStart: true,
    }),
  bundleValue: (body: Record<string, unknown>, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>('/nextgen/price/bundle-value', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
      retryOnColdStart: true,
    }),
  taxFeeBreakdown: (body: Record<string, unknown>, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>('/nextgen/price/tax-fee-breakdown', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
      retryOnColdStart: true,
    }),
  productMatch: (query?: string, region?: string, signal?: AbortSignal) => {
    const p = new URLSearchParams()
    if (query) p.set('query', query)
    if (region) p.set('region', region)
    const qs = p.toString()
    return apiRequest<Record<string, unknown>>(qs ? `/nextgen/price/product-match?${qs}` : '/nextgen/price/product-match', { signal })
  },

  studentMode: (budget = 8000) => apiRequest<Record<string, unknown>>(`/nextgen/experience/student-mode?monthly_budget=${budget}`),
  cashDigitalBridge: (signal?: AbortSignal) => apiRequest<Record<string, unknown>>('/nextgen/experience/cash-digital-bridge', { signal }),
  addCashExpense: (body: Record<string, unknown>, idempotencyKey?: string) =>
    apiRequest<Record<string, unknown>>('/nextgen/experience/cash-digital-bridge', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(body),
    }),
  deleteCashExpense: (id: string) =>
    apiRequest<void>(`/nextgen/experience/cash-digital-bridge/${id}`, { method: 'DELETE' }),
  getHousehold: (signal?: AbortSignal) => apiRequest<Record<string, unknown>>('/nextgen/experience/household', { signal }),
  addHouseholdMember: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/experience/household/members', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  addHouseholdPurchase: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/experience/household/purchases', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  localizeTerms: (lang: string) =>
    apiRequest<Record<string, unknown>>(`/nextgen/experience/localize?lang=${encodeURIComponent(lang)}`),
  glossary: (q?: string) =>
    apiRequest<Record<string, unknown>>(q ? `/nextgen/experience/glossary?q=${encodeURIComponent(q)}` : '/nextgen/experience/glossary'),

  ruleSimulate: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/platform/rule-simulate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listOfferConflicts: () => apiRequest<Record<string, unknown>>('/nextgen/platform/offer-conflicts'),
  flagOfferConflict: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/platform/offer-conflicts', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resolveOfferConflict: (id: string, body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/nextgen/platform/offer-conflicts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  merchantCategoryIntel: (merchant: string) =>
    apiRequest<Record<string, unknown>>(`/nextgen/platform/merchant-category?merchant=${encodeURIComponent(merchant)}`),
  integrationHealth: () => apiRequest<Record<string, unknown>>('/nextgen/platform/integration-health'),
  getPersonalisation: () => apiRequest<Record<string, unknown>>('/nextgen/platform/personalisation'),
  updatePersonalisation: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/nextgen/platform/personalisation', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
}

export const aiEcosystemApi = {
  providerStatus: (probe = false) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/providers/status?probe=${probe}`),
  verifyProvider: (provider: string) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/providers/${encodeURIComponent(provider)}/verify`, {
      method: 'POST',
    }),
  liveStatus: (probe = false) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/live-status?probe=${probe}`),
  parseQuery: (query: string) =>
    apiRequest<Record<string, unknown>>('/ecosystem-ai/parse-query', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  listModels: () => apiRequest<Record<string, unknown>[]>('/ecosystem-ai/models'),
  updateModel: (id: string, body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/models/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  routePreview: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/ecosystem-ai/route-preview', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listAgents: () => apiRequest<Record<string, unknown>>('/ecosystem-ai/agents'),
  runAgent: (agentName: string, body: Record<string, unknown>, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/agents/${agentName}/run`, {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
    }),
  listInvocations: (
    params:
      | number
      | {
          page?: number
          limit?: number
          agent_name?: string
          provider?: string
          complexity?: string
          status_filter?: string
          search?: string
          sort?: string
        } = 25
  ) => {
    const qs = new URLSearchParams()
    if (typeof params === 'number') {
      qs.set('limit', String(params))
    } else {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== 'ALL') qs.set(k, String(v))
      })
    }
    return apiRequest<Record<string, unknown>>(`/ecosystem-ai/invocations?${qs.toString()}`)
  },
  listCardsProvenance: (limit = 40) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/provenance/cards?limit=${limit}`),
  qualityAudit: () => apiRequest<Record<string, unknown>>('/ecosystem-ai/provenance/quality-audit'),
  listReviewQueue: (statusFilter?: string) =>
    apiRequest<Record<string, unknown>>(
      statusFilter
        ? `/ecosystem-ai/review-queue?status_filter=${encodeURIComponent(statusFilter)}`
        : '/ecosystem-ai/review-queue'
    ),
  enqueueReview: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/ecosystem-ai/review-queue', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  decideReview: (id: string, decision: 'APPROVED' | 'REJECTED', notes?: string) =>
    apiRequest<Record<string, unknown>>(`/ecosystem-ai/review-queue/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, notes }),
    }),
  listSyncCheckpoints: () => apiRequest<Record<string, unknown>>('/ecosystem-ai/sync/checkpoints'),
  recordSyncCheckpoint: (deviceId: string, platform: 'WEB' | 'ANDROID' | 'IOS') =>
    apiRequest<Record<string, unknown>>('/ecosystem-ai/sync/checkpoint', {
      method: 'POST',
      body: JSON.stringify({ device_id: deviceId, platform }),
    }),
}
