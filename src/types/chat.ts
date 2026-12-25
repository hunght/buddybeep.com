import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import { ChatError } from '~utils/errors'

export interface ChatMessageModel {
  id: string
  author: BotId | 'user'
  text: string | null
  image?: Blob
  outputImages?: OutputImage[]
  error?: ChatError
}

export interface PostData {
  authorName: string
  authorHeadline: string
  postContent: string
  postTimestamp: string
}
