import { types } from 'wechaty'
import { BotConfig } from '../config/index.js'
import { logger } from '../utils/logger.js'

export async function onFriendship(friendship: any, config: BotConfig): Promise<void> {
  if (friendship.type() !== types.Friendship.Receive) return

  if (!config.autoAcceptFriend) {
    logger.info('Friend request received but auto-accept is disabled')
    return
  }

  try {
    await friendship.accept()
    logger.info('Friend request accepted', { contact: friendship.contact().name() })
  } catch (error: any) {
    logger.error('Failed to accept friend request', { error: error?.message })
  }
}
