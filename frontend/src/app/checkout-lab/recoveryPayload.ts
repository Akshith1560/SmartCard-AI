type RecoveryPayload = {
  failure_reason: string
  failed_method_label: string
  merchant_name: string
  amount: number
  amount_debited: boolean
}

type RecoveryResult = { ok: true; payload: RecoveryPayload } | { ok: false; error: string }

export function buildRecoveryPayload(
  failureReason: string,
  failedMethod: string,
  merchantName: string,
  rawAmount: string,
  amountDebited: boolean,
): RecoveryResult {
  const merchant = merchantName.trim()
  const method = failedMethod.trim()
  const reason = failureReason.trim()
  const amount = Number(rawAmount)
  if (!merchant || Array.from(merchant).length > 255) {
    return { ok: false, error: 'Enter the actual merchant name (1–255 characters).' }
  }
  if (!method || Array.from(method).length > 120) {
    return { ok: false, error: 'Enter the failed payment method (1–120 characters).' }
  }
  if (Array.from(reason).length < 2 || Array.from(reason).length > 80) {
    return { ok: false, error: 'Select a valid failure symptom.' }
  }
  if (!rawAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Enter a transaction amount above zero.' }
  }
  return {
    ok: true,
    payload: {
      failure_reason: reason,
      failed_method_label: method,
      merchant_name: merchant,
      amount,
      amount_debited: amountDebited,
    },
  }
}
