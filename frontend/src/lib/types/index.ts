export type PaymentMethodType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'NET_BANKING' | 'WALLET'
export type CardNetwork = 'VISA' | 'MASTERCARD' | 'RUPAY' | 'AMEX' | 'DINERS' | 'OTHER'
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA'

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system'
  employment_type?: string | null
  preferred_categories: string[]
  notify_offer_expiry: boolean
  notify_reward_expiry: boolean
  notify_annual_fee: boolean
  notify_missed_savings: boolean
  upi_only_mode: boolean
  student_mode?: boolean
  preferred_language?: string
  voice_guide_enabled?: boolean
  high_contrast_mode?: boolean
  recommendation_priority?: string
  dashboard_widgets?: string[]
}

export interface User {
  id: string
  email: string
  phone?: string | null
  full_name: string
  date_of_birth?: string | null
  is_active: boolean
  is_verified: boolean
  is_admin: boolean
  is_minor: boolean
  consent_data_processing: boolean
  consent_marketing: boolean
  created_at: string
  updated_at: string
  last_login_at?: string | null
  preferences?: UserPreferences | null
}

export interface Bank {
  id: string
  name: string
  short_name: string
  logo_url?: string | null
  website_url?: string | null
  is_active: boolean
}

export interface CardProduct {
  id: string
  bank_id: string
  name: string
  category: string
  network: CardNetwork
  annual_fee: number
  joining_fee: number
  annual_fee_waiver_spend?: number | null
  reward_type: 'POINTS' | 'CASHBACK' | 'MILES'
  reward_rate: number
  reward_cap_monthly?: number | null
  reward_point_value: number
  reward_expiry_months?: number | null
  redemption_restrictions?: string | null
  fuel_surcharge_waiver: boolean
  is_lifetime_free: boolean
  is_active: boolean
  bank?: Bank | null
}

export interface MerchantCategory {
  id: string
  name: string
  code: string
}

export interface Merchant {
  id: string
  name: string
  aliases: string[]
  category_id?: string | null
  website_url?: string | null
  is_verified: boolean
  category?: MerchantCategory | null
}

export interface PaymentMethod {
  id: string
  type: PaymentMethodType
  nickname?: string | null
  bank_id?: string | null
  card_product_id?: string | null
  last4?: string | null
  network?: CardNetwork | null
  annual_spend_ytd: number
  reward_points_balance: number
  billing_cycle_day?: number | null
  notes?: string | null
  is_active: boolean
  created_at: string
  bank?: Bank | null
  card_product?: CardProduct | null
}

export interface Offer {
  id: string
  title: string
  description: string
  bank_id?: string | null
  merchant_id?: string | null
  payment_method_types: string[]
  eligible_card_product_ids: string[]
  offer_type: string
  discount_type: 'PERCENTAGE' | 'FLAT_AMOUNT'
  discount_value: number
  max_discount_amount?: number | null
  min_transaction_amount?: number | null
  applicable_categories: string[]
  exclusions?: string | null
  valid_from: string
  valid_until: string
  coupon_code?: string | null
  terms_and_conditions?: string | null
  source_url?: string | null
  is_conditional: boolean
  verification_status: 'VERIFIED' | 'UNVERIFIED' | 'EXPIRED' | 'FLAGGED'
  verified_at?: string | null
  is_user_submitted: boolean
  is_active: boolean
  created_at: string
  bank?: Bank | null
  merchant?: Merchant | null
}

export interface CalculationStep {
  step_order: number
  step_name: string
  amount_inr: number
  formula_note: string
}

export interface ExcludedOffer {
  offer_id: string
  offer_title: string
  reason: string
}

export interface RecommendationResult {
  id: string
  rank: number
  rail_label?: string | null
  payment_method_id?: string | null
  offer_id?: string | null
  instant_discount: number
  cashback_amount: number
  reward_points_earned: number
  reward_monetary_value: number
  processing_fee: number
  convenience_fee: number
  fuel_surcharge: number
  gst_on_charges: number
  emi_interest: number
  immediate_savings: number
  estimated_long_term_benefit: number
  net_benefit: number
  final_payable_amount: number
  effective_benefit_pct: number
  confidence_level: ConfidenceLevel
  explanation?: string | null
  conditions: string[]
  is_recommended: boolean
  is_conditional: boolean
  data_source: string
  last_verified_at?: string | null
  offer_valid_until?: string | null
  calculations: CalculationStep[]
  payment_method?: PaymentMethod | null
  offer?: Offer | null
}

export interface RecommendationQueryResponse {
  query_id: string
  amount: number
  merchant_name?: string | null
  is_minor_safe_mode: boolean
  recommendations: RecommendationResult[]
  best_recommendation?: RecommendationResult | null
  excluded_offers: ExcludedOffer[]
  calculation_summary: {
    options_evaluated: number
    excluded_offers_count?: number
    best_net_benefit: number
    best_final_payable?: number
    has_owned_methods?: boolean
    data_completeness?: string
  }
}

export interface EMIComparisonResponse {
  purchase_amount: number
  emi_months: number
  monthly_emi: number
  total_payment: number
  total_interest: number
  processing_fee: number
  gst_on_processing_fee: number
  total_emi_cost: number
  full_payment_net_cost: number
  emi_additional_cost: number
  is_emi_beneficial: boolean
  recommendation_summary: string
  break_even_months?: number | null
}

export interface DashboardAnalytics {
  total_spent_this_month: number
  total_savings_this_month: number
  total_cashback_this_month: number
  total_rewards_value_this_month: number
  total_discounts_this_month: number
  missed_savings_estimate: number
  top_payment_method?: string | null
  total_transactions: number
  savings_rate_pct: number
}

export interface NotificationItem {
  id: string
  type: string
  title: string
  body: string
  offer_id?: string | null
  payment_method_id?: string | null
  is_read: boolean
  scheduled_at?: string | null
  created_at: string
}

export interface InnovationProposal {
  id: string
  code: string
  title: string
  category: string
  problem_solved: string
  target_users: string
  user_experience: string
  technical_feasibility: string
  required_integrations: string
  financial_benefit: string
  privacy_security_implications: string
  development_complexity: string
  testing_requirements: string
  priority: string
  implementation_phase: string
  status: string
  upvotes: number
  has_upvoted?: boolean
  vote_status?: string | null
  created_at: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  pages: number
}
