declare module 'qrcode-terminal'

declare module 'qrcode-terminal'

declare module 'sql.js' {
  class Database {
    constructor(data?: ArrayLike<number> | Buffer | null)
    run(sql: string, params?: any[]): Database
    prepare(sql: string): Statement
    close(): void
    export(): Uint8Array
  }
  class Statement {
    bind(params?: any[]): boolean
    step(): boolean
    getAsObject(): Record<string, any>
    free(): boolean
  }
  export { Database, Statement }
  export default function initSqlJs(config?: any): Promise<{ Database: typeof Database }>
}