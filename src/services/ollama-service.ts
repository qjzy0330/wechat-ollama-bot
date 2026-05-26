import { Ollama } from 'ollama'
import { logger } from '../utils/logger.js'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export class OllamaService {
  private ollama: Ollama

  constructor(host: string, private model: string) {
    this.ollama = new Ollama({ host })
    logger.info('OllamaService initialized', { host, model })
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    try {
      const response = await this.ollama.chat({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      })
      const content = response.message.content
      logger.debug('Ollama chat response received', {
        model: this.model,
        inputMessages: messages.length,
        responseLength: content.length,
      })
      return content
    } catch (error: any) {
      const msg = error?.message || String(error)
      logger.error('Ollama call failed', { error: msg })
      throw new Error(`Ollama call failed: ${msg}`)
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await this.ollama.list()
      const models = response.models || []
      const modelAvailable = models.some((m) => m.name === this.model || m.name.startsWith(this.model.split(':')[0]))
      if (modelAvailable) {
        logger.info('Ollama is available, model found', { model: this.model })
      } else {
        logger.warn('Ollama is running but model not found', {
          model: this.model,
          availableModels: models.map((m) => m.name),
        })
      }
      return modelAvailable
    } catch (error: any) {
      logger.error('Ollama is not available', { error: error?.message || String(error) })
      return false
    }
  }
}
