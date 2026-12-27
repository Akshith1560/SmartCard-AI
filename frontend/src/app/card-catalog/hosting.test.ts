import { expect, test } from 'vitest'
import { cards } from './cards'

test('the SmartCard privacy link stays on the current deployment', () => {
  const card = cards.find(item => item.id === 'smartcard-ai-titanium')
  expect(card?.terms).toBe('/trust?tab=privacy')
})
