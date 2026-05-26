import { Room, Contact } from 'wechaty'
import { BotConfig } from '../config/index.js'
import { logger } from '../utils/logger.js'

export async function onRoomJoin(
  room: Room,
  inviteeList: Contact[],
  inviter: Contact,
  config: BotConfig,
): Promise<void> {
  if (!config.groupWelcomeEnabled) return

  const topic = await room.topic()
  if (config.groupWhitelist.length > 0 && !config.groupWhitelist.includes(topic)) {
    logger.debug('Room not in whitelist, skipping welcome', { topic })
    return
  }

  const names = inviteeList.map((c) => c.name()).join('、')
  try {
    await room.say(`${names} ${config.groupWelcomeMessage}`)
    logger.info('Welcome message sent', { room: topic, newMembers: names })
  } catch (error: any) {
    logger.error('Failed to send welcome message', { error: error?.message })
  }
}
