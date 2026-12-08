import { describe, expect, it } from 'vitest'
import { splitAssistantText } from './AssistantMessage'

describe('assistant message formatting', () => {
  it('parses emphasis without exposing markdown delimiters', () => {
    expect(splitAssistantText('**Top Option:** UPI\n_Source: NPCI_')).toEqual([
      { kind: 'strong', text: 'Top Option:' },
      { kind: 'text', text: ' UPI\n' },
      { kind: 'em', text: 'Source: NPCI' },
    ])
  })
  it('treats HTML as text', () => {
    expect(splitAssistantText('<script>alert(1)</script>')).toEqual([
      { kind: 'text', text: '<script>alert(1)</script>' },
    ])
  })
})
