import { Command, CommandContext } from '../services/command-registry.js'

export class HelpCommand implements Command {
  name = 'help'
  description = '显示帮助信息'

  constructor(private registry: { listCommands: () => Command[] }) {}

  async execute(_ctx: CommandContext): Promise<string> {
    const commands = this.registry.listCommands()
    const lines = commands.map((cmd) => `/${cmd.name} — ${cmd.description}`)
    return `可用命令：\n${lines.join('\n')}`
  }
}
