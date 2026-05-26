import { Contact } from 'wechaty'
import { OllamaService } from '../services/ollama-service.js'
import { logger } from '../utils/logger.js'

export async function onLogin(user: Contact, ollamaService: OllamaService): Promise<void> {
  logger.info('Bot logged in', { name: user.name() })

  const available = await ollamaService.isAvailable()
  if (!available) {
    logger.warn('Ollama is NOT available — AI replies will fail. Make sure Ollama is running and the model is pulled.')
  }
}
