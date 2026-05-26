import 'dotenv/config'
import { WechatyBuilder } from 'wechaty'
import { loadConfig } from './config/index.js'
import { ConversationStore } from './services/conversation-store.js'
import { OllamaService } from './services/ollama-service.js'
import { CommandRegistry } from './services/command-registry.js'
import { RateLimiter } from './utils/rate-limiter.js'
import { logger } from './utils/logger.js'
import { onScan } from './handlers/on-scan.js'
import { onLogin } from './handlers/on-login.js'
import { onFriendship } from './handlers/on-friendship.js'
import { onRoomJoin } from './handlers/on-room-join.js'
import { onMessage } from './handlers/on-message.js'
import { HelpCommand } from './commands/help.js'
import { ResetCommand } from './commands/reset.js'
import { TranslateCommand } from './commands/translate.js'
import { SummaryCommand } from './commands/summary.js'
import { SummaryService } from './services/summary-service.js'
import { mkdirSync } from 'fs'

async function main(): Promise<void> {
  const config = loadConfig()

  mkdirSync('./data', { recursive: true })

  const conversationStore = new ConversationStore('./data/conversations.db')
  await conversationStore.init()
  const ollamaService = new OllamaService(config.ollamaHost, config.ollamaModel)
  const commandRegistry = new CommandRegistry()
  const rateLimiter = new RateLimiter(config.rateLimitPerMinute)

  commandRegistry.register(new HelpCommand(commandRegistry))
  commandRegistry.register(new ResetCommand())
  commandRegistry.register(new TranslateCommand())
  const summaryCmd = new SummaryCommand()
  const summaryService = new SummaryService(conversationStore, ollamaService, config.summaryMaxMessages)
  summaryCmd.setSummaryService(summaryService)
  commandRegistry.register(summaryCmd)

  logger.info('Checking Ollama availability...')
  const available = await ollamaService.isAvailable()
  if (!available) {
    logger.error('Ollama is not available. Make sure Ollama is running and the model is pulled.')
    logger.error(`Run: ollama pull ${config.ollamaModel}`)
    process.exit(1)
  }

  const bot = WechatyBuilder.build({
    name: 'wechat-ollama-bot',
    puppet: config.puppet as any,
    ...(config.puppetToken ? { puppetOptions: { token: config.puppetToken } } : {}),
  })

  bot.on('scan', onScan)
  bot.on('login', (user) => onLogin(user, ollamaService))
  bot.on('message', onMessage({ bot, config, conversationStore, ollamaService, commandRegistry, rateLimiter }))
  bot.on('friendship', (friendship) => onFriendship(friendship, config))

  if (config.groupWelcomeEnabled) {
    bot.on('room-join', (room, inviteeList, inviter) =>
      onRoomJoin(room, inviteeList, inviter, config),
    )
  }

  const shutdown = async () => {
    logger.info('Shutting down...')
    await bot.stop()
    conversationStore.close()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  // Auto-cleanup: purge old messages on startup + periodic timer
  {
    const { before } = conversationStore.purgeOldMessages(config.cleanupKeepDays)
    logger.info('Startup cleanup complete', { keepDays: config.cleanupKeepDays, deletedBefore: before })

    const intervalMs = config.cleanupIntervalDays * 24 * 60 * 60 * 1000
    setInterval(() => {
      const result = conversationStore.purgeOldMessages(config.cleanupKeepDays)
      logger.info('Periodic cleanup complete', {
        keepDays: config.cleanupKeepDays,
        before: result.before,
        after: result.after,
      })
    }, intervalMs)
    logger.info('Auto-cleanup scheduled', { intervalDays: config.cleanupIntervalDays })
  }

  await bot.start()
  logger.info('Bot started. Scan the QR code to login.')
}

main().catch((error) => {
  logger.error('Fatal error', { error: error?.message })
  process.exit(1)
})
