import { Command, CommandContext } from '../services/command-registry.js'
import { SummaryService } from '../services/summary-service.js'

export class SummaryCommand implements Command {
  name = 'summary'
  description = '摘要最近 N 天的聊天要点，格式：/summary [days]'

  private summaryService!: SummaryService

  setSummaryService(svc: SummaryService) {
    this.summaryService = svc
  }

  async execute(ctx: CommandContext): Promise<string | null> {
    const parts = ctx.args.trim().split(/\s+/).filter(Boolean)
    let days = ctx.config.summaryDefaultDays || 7
    if (parts[0] && !isNaN(Number(parts[0]))) days = Math.max(1, Math.min(30, Number(parts[0])))

    const result = await this.summaryService.summarize(ctx.contactId, ctx.roomId, days)

    if (!result.summary || result.summary.length === 0) return '最近没有可用的聊天记录进行摘要。'

    const lines = [] as string[]
    lines.push('要点：')
    for (const s of result.summary.slice(0, 6)) {
      lines.push(`- ${s}`)
    }
    if (result.actions && result.actions.length > 0) {
      lines.push('\n行动项：')
      for (const a of result.actions.slice(0, 10)) {
        const owner = a.owner ? `${a.owner}: ` : ''
        const due = a.due ? ` (截止 ${a.due})` : ''
        lines.push(`- ${owner}${a.task}${due}`)
      }
    }
    if (result.qna && result.qna.length > 0) {
      lines.push('\n重要问答：')
      for (const q of result.qna.slice(0, 8)) {
        lines.push(`- 问：${q.q}\n  答：${q.a}`)
      }
    }

    return lines.join('\n')
  }
}
