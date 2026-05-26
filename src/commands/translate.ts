import { Command, CommandContext } from '../services/command-registry.js'

export class TranslateCommand implements Command {
  name = 'translate'
  description = '翻译文本（自动检测语言）'

  async execute(ctx: CommandContext): Promise<string> {
    if (!ctx.args) {
      return '请输入要翻译的文本，例如：/translate 你好世界'
    }

    const response = await ctx.ollamaService.chat([
      {
        role: 'system',
        content: '你是翻译专家。将用户提供的文本翻译成中文（如果是中文则翻译成英文）。只输出翻译结果，不要解释。',
      },
      { role: 'user', content: ctx.args },
    ])
    return response
  }
}
