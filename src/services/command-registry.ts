import { ConversationStore } from './conversation-store.js'
import { OllamaService } from './ollama-service.js'
import { BotConfig } from '../config/index.js'

export interface CommandContext {
  contactId: string
  roomId?: string
  args: string
  conversationStore: ConversationStore
  ollamaService: OllamaService
  config: BotConfig
}

export interface Command {
  name: string
  description: string
  execute(ctx: CommandContext): Promise<string | null>
}

export class CommandRegistry {
  private commands = new Map<string, Command>()

  register(command: Command): void {
    this.commands.set(command.name, command)
  }

  async execute(name: string, ctx: CommandContext): Promise<string | null> {
    const cmd = this.commands.get(name)
    if (!cmd) return null
    return cmd.execute(ctx)
  }

  listCommands(): Command[] {
    return [...this.commands.values()]
  }
}