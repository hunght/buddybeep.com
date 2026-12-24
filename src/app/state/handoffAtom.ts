import { atom } from 'jotai'
import { BotId } from '~app/bots'

export const pendingHandoffAtom = atom<{ targetBotId: BotId; prompt: string } | null>(null)
