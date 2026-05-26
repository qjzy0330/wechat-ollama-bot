type LogLevel = 'debug' | 'info' | 'warn' | 'error'

function format(level: LogLevel, msg: string): string {
  return `${new Date().toISOString()} [${level}] ${msg}`
}

export const logger = {
  debug: (msg: string, ...args: any[]): void => {
    if (process.env.DEBUG === 'true') {
      console.log(format('debug', msg), ...args)
    }
  },
  info: (msg: string, ...args: any[]): void => {
    console.log(format('info', msg), ...args)
  },
  warn: (msg: string, ...args: any[]): void => {
    console.warn(format('warn', msg), ...args)
  },
  error: (msg: string, ...args: any[]): void => {
    console.error(format('error', msg), ...args)
  },
}
