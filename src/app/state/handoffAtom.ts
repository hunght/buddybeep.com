import { atom } from 'jotai'
import { BotId } from '~app/bots'
import type { BattleModeId } from '~utils/battle-engine'

export const pendingHandoffAtom = atom<{ targetBotId: BotId; prompt: string } | null>(null)
export const pendingBattleAtom = atom<{ prompt: string; mode?: BattleModeId } | null>(null)
