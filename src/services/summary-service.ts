import { ConversationStore } from './conversation-store.js'
import { OllamaService, ChatMessage } from './ollama-service.js'
import { logger } from '../utils/logger.js'

export interface SummaryResult {
  summary: string[]
  actions: Array<{ owner?: string; task: string; due?: string; context?: string }>
  qna: Array<{ q: string; a: string }>
  people: string[]
  links: string[]
}

export class SummaryService {
  constructor(private conversationStore: ConversationStore, private ollamaService: OllamaService, private maxMessages = 1000) {}

  async summarize(contactId: string, roomId: string | undefined, days = 7): Promise<SummaryResult> {
    const since = Date.now() - days * 24 * 60 * 60 * 1000
    let messages = this.conversationStore.getMessagesSince(contactId, roomId, since, this.maxMessages)

    if (!messages || messages.length === 0) {
      return { summary: [], actions: [], qna: [], people: [], links: [] }
    }

    // Build prompt: include recent messages (user/assistant) as lines
    const lines = messages.map((m) => `[${new Date(m.created_at).toISOString()}] ${m.role.toUpperCase()}: ${m.content}`)
    const joined = lines.join('\n')

    // If too long, trim to last N characters
    const maxInputChars = 15000
    const input = joined.length > maxInputChars ? joined.slice(-maxInputChars) : joined

    const systemPrompt = `你是聊天摘要助手。输入是一段按时间排序的聊天记录（包含时间戳、角色和内容）。请用中文输出 JSON，字段：summary（关键要点数组）、actions（行动项数组，每项包含 owner, task, due 可选字段）、qna（重要问题及回答数组）、people（被提及人员数组）、links（提到的 URL 或时间点数组）。输出应简洁，summary 每项不超过 24 个字。只输出 JSON，不要多余说明。\n\n聊天记录开始:\n` + input

    const messagesForOllama: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: '请对以上聊天记录生成摘要，按照 JSON 格式输出。' },
    ]

    logger.info('Calling Ollama for summary', { messagesCount: messagesForOllama.length, inputLength: input.length })
    const raw = await this.ollamaService.chat(messagesForOllama)

    // Try parse JSON
    try {
      const parsed = JSON.parse(raw)
      return {
        summary: parsed.summary || [],
        actions: parsed.actions || [],
        qna: parsed.qna || [],
        people: parsed.people || [],
        links: parsed.links || [],
      }
    } catch (e: any) {
      logger.warn('Failed to parse summary JSON, returning fallback', { error: e?.message })
      // Fallback: return the raw text in summary
      return { summary: [raw.slice(0, 500)], actions: [], qna: [], people: [], links: [] }
    }
  }
}
