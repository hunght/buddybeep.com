import { Menu, Transition } from '@headlessui/react'
import { FC, Fragment } from 'react'
import { FiActivity, FiClock, FiDownload, FiMoreHorizontal, FiSettings } from 'react-icons/fi'

interface Props {
  onOpenHistory: () => void
  onExportMarkdown: () => void
  onOpenSettings: () => void
  onOpenDiagnostics: () => void
}

const MenuDropDown: FC<Props> = ({ onOpenHistory, onExportMarkdown, onOpenSettings, onOpenDiagnostics }) => {
  return (
    <Menu as="div" className="relative text-primary-text">
      <Menu.Button
        aria-label="More actions"
        title="More actions"
        className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
      >
        <FiMoreHorizontal size={16} />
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
        <Menu.Items className="absolute right-0 z-30 mt-1.5 w-48 origin-top-right rounded-xl border border-primary-border bg-primary-background shadow-lg focus:outline-none py-1">
          <Menu.Item>
            {({ active }) => (
              <button
                type="button"
                onClick={onOpenHistory}
                className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 ${active ? 'bg-secondary' : ''}`}
              >
                <FiClock size={14} className="opacity-75" />
                History
              </button>
            )}
          </Menu.Item>
          <Menu.Item>
            {({ active }) => (
              <button
                type="button"
                onClick={onExportMarkdown}
                className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 ${active ? 'bg-secondary' : ''}`}
              >
                <FiDownload size={14} className="opacity-75" />
                Export Markdown
              </button>
            )}
          </Menu.Item>
          <div className="my-1 border-t border-primary-border" />
          <Menu.Item>
            {({ active }) => (
              <button
                type="button"
                onClick={onOpenSettings}
                className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 ${active ? 'bg-secondary' : ''}`}
              >
                <FiSettings size={14} className="opacity-75" />
                Settings
              </button>
            )}
          </Menu.Item>
          <Menu.Item>
            {({ active }) => (
              <button
                type="button"
                onClick={onOpenDiagnostics}
                className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 ${active ? 'bg-secondary' : ''}`}
              >
                <FiActivity size={14} className="opacity-75" />
                Diagnostics
              </button>
            )}
          </Menu.Item>
        </Menu.Items>
      </Transition>
    </Menu>
  )
}

export default MenuDropDown
