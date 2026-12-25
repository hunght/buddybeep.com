import { Menu, Transition } from '@headlessui/react'
import { FC, Fragment, ReactNode } from 'react'
import { BotId } from '~app/bots'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'

interface Props {
  triggerNode: ReactNode
  selectedBotId: BotId
  onChange: (botId: BotId) => void
  onOpenCompare?: () => void
  onOpenGroupChat?: () => void
  onOpenBotsHub?: () => void
  align?: 'left' | 'right'
}

const SwitchBotDropdown: FC<Props> = (props) => {
  const enabledBots = useEnabledBots()
  return (
    <Menu as="div" className="relative inline-block text-left">
      <Menu.Button className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue rounded-lg">
        {props.triggerNode}
      </Menu.Button>
      <Transition
        as={Fragment}
        enter="transition ease-out duration-100"
        enterFrom="transform opacity-0 scale-95"
        enterTo="transform opacity-100 scale-100"
        leave="transition ease-in duration-75"
        leaveFrom="transform opacity-100 scale-100"
        leaveTo="transform opacity-0 scale-95"
      >
        <Menu.Items
          className={`absolute ${props.align === 'right' ? 'right-0' : 'left-0'} z-30 mt-1.5 py-1 min-w-[190px] rounded-xl bg-primary-background border border-primary-border shadow-lg focus:outline-none max-h-[300px] overflow-y-auto`}
        >
          {enabledBots.map(({ botId, bot }) => {
            if (botId === props.selectedBotId) {
              return null
            }
            return (
              <Menu.Item key={botId}>
                {({ active }) => (
                  <button
                    type="button"
                    className={`w-full px-3 py-2 text-left flex flex-row items-center gap-2.5 text-sm ${
                      active ? 'bg-secondary text-primary-text' : 'text-primary-text'
                    }`}
                    onClick={() => props.onChange(botId)}
                  >
                    <img src={bot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                    <span className="truncate">{bot.name}</span>
                  </button>
                )}
              </Menu.Item>
            )
          })}
          {(props.onOpenCompare || props.onOpenGroupChat || props.onOpenBotsHub) && (
            <>
              <div className="my-1 border-t border-primary-border" />
              {props.onOpenBotsHub && (
                <Menu.Item>
                  {({ active }) => (
                    <button
                      type="button"
                      className={`w-full px-3 py-2 text-left text-xs font-medium ${
                        active ? 'bg-secondary text-primary-text' : 'text-secondary-text'
                      }`}
                      onClick={props.onOpenBotsHub}
                    >
                      Bots Hub…
                    </button>
                  )}
                </Menu.Item>
              )}
              {props.onOpenCompare && (
                <Menu.Item>
                  {({ active }) => (
                    <button
                      type="button"
                      className={`w-full px-3 py-2 text-left text-xs font-medium ${
                        active ? 'bg-secondary text-primary-text' : 'text-secondary-text'
                      }`}
                      onClick={props.onOpenCompare}
                    >
                      AI Battle Arena…
                    </button>
                  )}
                </Menu.Item>
              )}
              {props.onOpenGroupChat && (
                <Menu.Item>
                  {({ active }) => (
                    <button
                      type="button"
                      className={`w-full px-3 py-2 text-left text-xs font-medium ${
                        active ? 'bg-secondary text-primary-text' : 'text-secondary-text'
                      }`}
                      onClick={props.onOpenGroupChat}
                    >
                      Group Chat (2–4 bots)…
                    </button>
                  )}
                </Menu.Item>
              )}
            </>
          )}
        </Menu.Items>
      </Transition>
    </Menu>
  )
}

export default SwitchBotDropdown
