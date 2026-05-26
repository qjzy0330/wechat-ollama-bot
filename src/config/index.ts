import 'dotenv/config'

export interface BotConfig {
  puppet: string
  puppetToken?: string
  ollamaHost: string
  ollamaModel: string
  persona: string
  commandPrefix: string
  autoAcceptFriend: boolean
  rateLimitPerMinute: number
  maxHistoryMessages: number
  groupReplyOnMentionOnly: boolean
  groupWelcomeEnabled: boolean
  groupWelcomeMessage: string
  privateWhitelist: string[]
  groupWhitelist: string[]
  summaryDefaultDays: number
  summaryMaxMessages: number

  // Auto-cleanup settings
  cleanupIntervalDays: number
  cleanupKeepDays: number
}

export function loadConfig(): BotConfig {
  return {
    puppet: process.env.WECHATY_PUPPET || 'wechaty-puppet-xp',
    puppetToken: process.env.WECHATY_PUPPET_SERVICE_TOKEN,
    ollamaHost: process.env.OLLAMA_HOST || 'http://127.0.0.1:11434',
    ollamaModel: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
    persona: process.env.PERSONA || '你是一个友好的AI助手，用中文回复。',
    commandPrefix: process.env.COMMAND_PREFIX || '/',
    autoAcceptFriend: process.env.AUTO_ACCEPT_FRIEND === 'true',
    rateLimitPerMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE || '20', 10),
    maxHistoryMessages: parseInt(process.env.MAX_HISTORY_MESSAGES || '50', 10),
    groupReplyOnMentionOnly: process.env.GROUP_REPLY_ON_MENTION_ONLY !== 'false',
    groupWelcomeEnabled: process.env.GROUP_WELCOME_ENABLED === 'true',
    groupWelcomeMessage: process.env.GROUP_WELCOME_MESSAGE || '欢迎加入群聊！输入 /help 查看我能做什么～',
    privateWhitelist: (process.env.PRIVATE_WHITELIST || '').split(',').filter(Boolean),
    groupWhitelist: (process.env.GROUP_WHITELIST || '').split(',').filter(Boolean),
    summaryDefaultDays: parseInt(process.env.SUMMARY_DEFAULT_DAYS || '7', 10),
    summaryMaxMessages: parseInt(process.env.SUMMARY_MAX_MESSAGES || '1000', 10),

    cleanupIntervalDays: parseInt(process.env.CLEANUP_INTERVAL_DAYS || '7', 10),
    cleanupKeepDays: parseInt(process.env.CLEANUP_KEEP_DAYS || '7', 10),
  }
}
