import qrcodeTerminal from 'qrcode-terminal'
import { logger } from '../utils/logger.js'

export function onScan(qrcode: string, status: number): void {
  logger.info('Scan QR code to login', { status })
  qrcodeTerminal.generate(qrcode, { small: true }, (qr: string) => {
    console.log(qr)
  })
}
