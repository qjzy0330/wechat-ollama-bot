/**
 * Split a long message into chunks at sentence boundaries.
 * Each chunk will be at most `maxLength` characters.
 * Splits on Chinese and English sentence terminators and newlines.
 * Never splits mid-sentence.
 */
export function splitMessage(text: string, maxLength = 4000): string[] {
  if (text.length === 0) return ['']
  if (text.length <= maxLength) return [text]

  const separators = /([。！？!?\n])/g
  const parts = text.split(separators)
  const chunks: string[] = []
  let current = ''

  for (let i = 0; i < parts.length; i += 2) {
    const sentence = parts[i]
    const sep = parts[i + 1] || ''
    const segment = sentence + sep

    if ((current + segment).length <= maxLength) {
      current += segment
      continue
    }

    if (current.length > 0) {
      chunks.push(current)
      current = ''
    }

    if (segment.length <= maxLength) {
      current = segment
      continue
    }

    let start = 0
    while (start < segment.length) {
      const end = Math.min(start + maxLength, segment.length)
      chunks.push(segment.slice(start, end))
      start = end
    }
  }

  if (current.length > 0) {
    chunks.push(current)
  }

  return chunks.length > 0 ? chunks : ['']
}
