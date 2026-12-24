import { Suspense, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BeatLoader } from 'react-spinners'
import useSWR from 'swr'
import { loadLocalPrompts, Prompt, removeLocalPrompt, saveLocalPrompt, updateLocalPrompt } from '~services/prompts'
import { uuid } from '~utils'
import Button from '../Button'

import { BotId } from '~app/bots'
import { PromptItem } from './PromptItem'
import { PromptForm } from './PromptForm'
import Sidebar from './Sidebar'
import { agentsByCategoryAtom, categoryAtom, getAllAgentsAtom, promptLibraryAtom } from '~app/state/agentAtom'
import { useAtom, useAtomValue } from 'jotai'
import { SearchInput } from './SearchInput'
import { MyPromptItem } from './MyPromptItem'

function CommunityPrompts(props: {
  insertPrompt: ({ botId, agentId }: { botId: BotId; agentId: string | null }) => void
}) {
  const { t } = useTranslation()
  const [formData, setFormData] = useState<Prompt | null>(null)
  const [, setPromptLibrary] = useAtom(promptLibraryAtom)

  const syncPromptLibrary = useCallback(
    (prompts: Prompt[]) => {
      setPromptLibrary(
        Object.fromEntries(
          prompts.map((prompt) => [
            prompt.agentId,
            { agentId: prompt.agentId, name: prompt.name, prompt: prompt.prompt, avatar: null },
          ]),
        ),
      )
    },
    [setPromptLibrary],
  )

  const { data: userPrompts, mutate } = useSWR<Prompt[]>('local-prompts', async () => {
    const prompts = await loadLocalPrompts()
    syncPromptLibrary(prompts)
    return prompts
  })

  const savePrompt = useCallback(
    async ({ agentId, name, prompt, botId }: { agentId?: string; name: string; prompt: string; botId: BotId }) => {
      const next = await saveLocalPrompt({ agentId: agentId || uuid(), name, prompt, botId })
      syncPromptLibrary(next)
      await mutate(next, false)
      setFormData(null)
    },
    [mutate, syncPromptLibrary],
  )

  const editPrompt = useCallback(
    async (id: string, name: string, prompt: string) => {
      const next = await updateLocalPrompt(id, { name, prompt })
      syncPromptLibrary(next)
      await mutate(next, false)
    },
    [mutate, syncPromptLibrary],
  )

  const removePrompt = useCallback(
    async (id: string) => {
      const next = await removeLocalPrompt(id)
      syncPromptLibrary(next)
      await mutate(next, false)
    },
    [mutate, syncPromptLibrary],
  )

  const create = useCallback(() => {
    setFormData({ agentId: uuid(), name: '', prompt: '', botId: 'gemini' })
  }, [])

  const agentsArray = useAtomValue(agentsByCategoryAtom)
  const [category, setCategory] = useAtom(categoryAtom)
  const allAgents = useAtomValue(getAllAgentsAtom)

  if (category.category === 'My Prompts') {
    return (
      <div>
        <h2 className="text-2xl font-bold text-primary-text mb-3">{t('My Prompts')}</h2>
        <p className="text-xs opacity-70 mb-3 text-primary-text">
          Stored locally in your browser. No account or cloud sync required.
        </p>
        {!userPrompts ? (
          <BeatLoader size={10} color="rgb(var(--primary-text))" />
        ) : userPrompts.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            {userPrompts.map((prompt) => (
              <MyPromptItem
                key={prompt.agentId}
                id={prompt.agentId}
                title={prompt.name ?? ''}
                prompt={prompt.prompt ?? ''}
                insertPrompt={props.insertPrompt}
                clonePrompt={(botId: BotId) =>
                  savePrompt({ agentId: uuid(), name: prompt.name ?? '', prompt: prompt.prompt ?? '', botId })
                }
                remove={() => removePrompt(prompt.agentId)}
                edit={editPrompt}
              />
            ))}
          </div>
        ) : (
          <div className="relative block w-full rounded-lg border-2 border-dashed border-gray-300 p-3 text-center text-sm mt-5 text-primary-text">
            You have no custom prompts.
          </div>
        )}
        <div className="mt-5">
          {formData ? (
            <PromptForm initialData={formData} onSubmit={savePrompt} onClose={() => setFormData(null)} />
          ) : (
            <Button text={t('Create new prompt')} size="small" onClick={create} />
          )}
        </div>
      </div>
    )
  }

  if (category.category !== null || category.subcategory !== null) {
    return (
      <div>
        <div className="flex flex-row justify-between">
          <div className="flex flex-row text-2xl ">
            <h2
              className="font-bold text-primary-text mb-3 hover:text-blue-500 cursor-pointer"
              onClick={() => {
                setCategory({ category: null, subcategory: null })
              }}
            >
              {t('All')}
            </h2>
            {category.category && (
              <>
                <h2 className="font-bold text-secondary-text px-4 ">{'/'}</h2>
                <h2
                  className="font-bold text-primary-text mb-3 hover:text-blue-500 cursor-pointer"
                  onClick={() => {
                    setCategory({ category: category.category, subcategory: null })
                  }}
                >
                  {t(category.category)}
                </h2>
              </>
            )}
            {category.subcategory && (
              <>
                <h2 className="font-bold text-secondary-text px-4">{'/'}</h2>
                <h2 className="font-bold text-primary-text mb-3 ">{t(category.subcategory)}</h2>
              </>
            )}
          </div>
          <SearchInput />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
          {agentsArray.map((prompt) => (
            <PromptItem
              key={prompt.agentId}
              agent={allAgents[prompt.agentId]}
              title={prompt.name}
              prompt={prompt.prompt}
              insertPrompt={props.insertPrompt}
              clonePrompt={async (botId: BotId) => {
                await savePrompt({ agentId: uuid(), name: prompt.name, prompt: prompt.prompt, botId })
                setCategory({ category: 'My Prompts', subcategory: null })
              }}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-row justify-between">
        <h2 className="text-2xl font-bold text-primary-text mb-3">{t('All')}</h2>
        <SearchInput />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
        {agentsArray.map((prompt) => (
          <PromptItem
            key={prompt.agentId}
            agent={allAgents[prompt.agentId]}
            title={prompt.name}
            prompt={prompt.prompt}
            insertPrompt={props.insertPrompt}
            clonePrompt={(botId: BotId) => {
              savePrompt({ agentId: uuid(), name: prompt.name ?? '', prompt: prompt.prompt ?? '', botId })
            }}
          />
        ))}
      </div>
      <span className="text-sm mt-5 block text-primary-text">
        Contribute on{' '}
        <a
          href="https://github.com/buddybeep-dev/community-prompts"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          GitHub
        </a>{' '}
        or{' '}
        <a
          href="https://openprompt.co/?utm_source=buddybeep"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenPrompt
        </a>
      </span>
    </>
  )
}

const PromptLibrary = (props: {
  insertPrompt: ({ botId, agentId }: { botId: BotId; agentId: string | null }) => void
}) => {
  const insertPrompt = useCallback(
    ({ botId, agentId }: { botId: BotId; agentId: string | null }) => {
      props.insertPrompt({ botId, agentId })
    },
    [props],
  )

  return (
    <Suspense fallback={<BeatLoader size={10} className="mt-5 " color="rgb(var(--primary-text))" />}>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex-grow p-5">
          <CommunityPrompts insertPrompt={insertPrompt} />
        </div>
      </div>
    </Suspense>
  )
}

export default PromptLibrary
