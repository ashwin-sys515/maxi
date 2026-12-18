export function compositionRequest(prompt) {
  return String(prompt)
    .replace(
      /\s+(?:in|into|on)\s+(?:(?:the|a|my|our)\s+)?(?:notepad|note ?pad)\b[\s\S]*$/i,
      '',
    )
    .replace(
      /^\s*(?:(?:hey|hi)\s+maxi[,]?\s*)?(?:(?:please|can you|could you|would you)\s+)?(?:write|compose|draft|create|make)\s+(?:me\s+)?/i,
      '',
    )
    .replace(/\bfor me\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/g, '')
    .trim()
}

export function compositionPrompt(request) {
  return [
    'Create the requested writing now.',
    'Return only the finished piece, not the instruction, a paraphrase, a title, or an explanation.',
    `Writing request: ${request}`,
  ].join('\n\n')
}
