import React from 'react'

// Safe subset for plain assistant text: bold and emphasis only.
// React escapes all input. No raw HTML, arbitrary links or script execution.
export function splitAssistantText(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g).filter(Boolean).map(part => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return { kind: 'strong' as const, text: part.slice(2, -2) }
    }
    if (part.startsWith('_') && part.endsWith('_')) {
      return { kind: 'em' as const, text: part.slice(1, -1) }
    }
    return { kind: 'text' as const, text: part }
  })
}

export function AssistantMessage({ content }: { content: string }) {
  return <>{splitAssistantText(content).map((part, i) =>
    part.kind === 'strong' ? <strong key={i}>{part.text}</strong> :
    part.kind === 'em' ? <em key={i}>{part.text}</em> :
    <React.Fragment key={i}>{part.text}</React.Fragment>
  )}</>
}
