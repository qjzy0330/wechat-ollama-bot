import { Message, types } from 'wechaty'
import { Wechaty } from 'wechaty'
import { BotConfig } from '../config/index.js'
import { ConversationStore } from '../services/conversation-store.js'
import { OllamaService } from '../services/ollama-service.js'
import { CommandRegistry, CommandContext } from '../services/command-registry.js'
import { RateLimiter } from '../utils/rate-limiter.js'
import { splitMessage } from '../utils/message-splitter.js'
import { logger } from '../utils/logger.js'

interface MessageContext {
  bot: Wechaty
  config: BotConfig
  conversationStore: ConversationStore
  ollamaService: OllamaService
  commandRegistry: CommandRegistry
  rateLimiter: RateLimiter
}

export function onMessage(ctx: MessageContext) {
  return async (msg: Message): Promise<void> => {
    try {
      if (msg.self()) return
      if (msg.type() !== types.Message.Text) return

      const text = msg.text().trim()
      const contact = msg.talker()
      const room = msg.room()
      const contactId = contact.id
      const roomId = room?.id

      logger.info('Received message event', {
        from: contact.name(),
        room: room ? await room.topic() : 'private',
        text,
        type: msg.type(),
      })

      // Whitelist check
      if (ctx.config.privateWhitelist.length > 0 || ctx.config.groupWhitelist.length > 0) {
        if (room) {
          const topic = await room.topic()
          if (ctx.config.groupWhitelist.length > 0 && !ctx.config.groupWhitelist.includes(topic)) return
        } else {
          const alias = await contact.alias()
          if (ctx.config.privateWhitelist.length > 0 && !ctx.config.privateWhitelist.includes(alias || contact.name())) return
        }
      }

      // Rate limit
      if (!ctx.rateLimiter.check(contactId)) {
        logger.debug('Rate limited', { contactId })
        return
      }

      // Group: reply only when @mentioned
      let processedText = text
      if (room && ctx.config.groupReplyOnMentionOnly) {
        const mentionSelf = text.includes(`@${ctx.bot.currentUser.name()}`)
        if (!mentionSelf) return
        processedText = text.replace(/@\S+\s?/g, '').trim()
        if (!processedText) return
      }

      // Command check
      if (processedText.startsWith(ctx.config.commandPrefix)) {
        const parts = processedText.slice(ctx.config.commandPrefix.length).split(/\s+/)
        const cmdName = parts[0]
        const cmdArgs = parts.slice(1).join(' ')

        const cmdCtx: CommandContext = {
          contactId,
          roomId,
          args: cmdArgs,
          conversationStore: ctx.conversationStore,
          ollamaService: ctx.ollamaService,
          config: ctx.config,
        }

        const result = await ctx.commandRegistry.execute(cmdName, cmdCtx)
        if (result !== null) {
          const chunks = splitMessage(result)
          for (const chunk of chunks) {
            try {
              await msg.say(chunk)
            } catch (e: any) {
              console.error('puppet send failed:', e.message)
            }
          }
          return
        }
      }

      // AI chat
      const history = ctx.conversationStore.getHistory(contactId, roomId, ctx.config.maxHistoryMessages)
      const messages = [
        { role: 'system' as const, content: ctx.config.persona },
        ...history.map((h: any) => ({ role: h.role as 'user' | 'assistant', content: h.content })),
        { role: 'user' as const, content: processedText },
      ]

      logger.info('Calling OllamaService.chat', { messagesCount: messages.length })
      let response: string
      try {
        response = await ctx.ollamaService.chat(messages)
      } catch (e: any) {
        logger.error('OllamaService.chat failed', { error: e?.message || String(e) })
        return
      }

      logger.info('OllamaService returned response', { length: response.length })
      logger.debug('OllamaService response snippet', { snippet: response.slice(0, 200) })

      try {
        ctx.conversationStore.addMessage(contactId, roomId, 'user', processedText)
        ctx.conversationStore.addMessage(contactId, roomId, 'assistant', response)
      } catch (e: any) {
        logger.error('Failed to save conversation history', { error: e?.message || String(e) })
      }

      const chunks = splitMessage(response)
      const dedupedChunks = chunks.filter((chunk, idx) => idx === 0 || chunk !== chunks[idx - 1])
      logger.info('Response split into chunks', { chunksCount: chunks.length, dedupedCount: dedupedChunks.length })
      for (let i = 0; i < dedupedChunks.length; i++) {
        const chunk = dedupedChunks[i]
        if (!chunk) continue
        logger.info('Sending chunk', { index: i + 1, total: dedupedChunks.length, snippet: chunk.slice(0, 120) })
        let sent = false
        try {
          await msg.say(chunk)
          logger.info('Sent chunk via msg.say', { index: i + 1 })
          sent = true
        } catch (e: any) {
          logger.warn('msg.say failed for chunk, will attempt contact.say', { index: i + 1, error: e?.message || String(e) })
        }

        if (!sent) {
          try {
            await contact.say(chunk)
            logger.info('Sent chunk via contact.say', { index: i + 1 })
            sent = true
          } catch (e2: any) {
            logger.error('Fallback contact.say failed', { index: i + 1, error: e2?.message || String(e2) })
          }
        }

        if (!sent) {
          logger.error('Failed to send chunk by any method', { index: i + 1 })
        }
      }

      logger.info('Replied to message', {
        contact: contact.name(),
        room: room ? await room.topic() : 'private',
        inputLength: processedText.length,
        outputLength: response.length,
      })
    } catch (error: any) {
      logger.error('Error handling message', { error: error?.message })
    }
  }
}
