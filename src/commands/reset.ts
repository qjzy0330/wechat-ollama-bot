import { Command, CommandContext } from '../services/command-registry.js'

export class ResetCommand implements Command {
  name = 'reset'
  description = '清空对话记录'

  async execute(ctx: CommandContext): Promise<string> {
    ctx.conversationStore.clearHistory(ctx.contactId, ctx.roomId)
    return '对话记录已清空 ✨'
  }
}
