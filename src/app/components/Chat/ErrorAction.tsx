import { FC, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { ConversationContext } from '~app/context'
import { ChatError, ErrorCode } from '~utils/errors'
import Button, { Props as ButtonProps } from '../Button'

const ActionButton: FC<ButtonProps> = (props) => {
  return <Button {...props} size="small" className="font-medium underline" color="primary" />
}

const ErrorAction: FC<{ error: ChatError }> = ({ error }) => {
  const conversation = useContext(ConversationContext)
  const { t } = useTranslation()

  if (error.code === ErrorCode.GPT4_MODEL_WAITLIST) {
    return (
      <a href="https://openai.com/waitlist/gpt-4-api" target="_blank" rel="noopener noreferrer">
        <ActionButton text={t('Join the waitlist')} />
      </a>
    )
  }
  if (error.code === ErrorCode.CLAUDE_WEB_UNAUTHORIZED) {
    return (
      <a href="https://claude.ai" target="_blank" rel="noopener noreferrer">
        <ActionButton text={t('Login to Claude.ai')} />
      </a>
    )
  }
  if (error.code === ErrorCode.BARD_UNAUTHORIZED) {
    return (
      <a href="https://gemini.google.com" target="_blank" rel="noopener noreferrer">
        <ActionButton text={t('Login to Gemini')} />
      </a>
    )
  }
  const chatSite = {
    [ErrorCode.GROK_UNAVAILABLE]: ['https://grok.com/', 'Open Grok'],
    [ErrorCode.CLAUDE_TAB_UNAVAILABLE]: ['https://claude.ai/new', 'Open Claude'],
    [ErrorCode.CHATGPT_TAB_UNAVAILABLE]: ['https://chatgpt.com/', 'Open ChatGPT'],
  } as Partial<Record<ErrorCode, string[]>>
  const site = chatSite[error.code]
  if (site) {
    return (
      <a href={site[0]} target="_blank" rel="noopener noreferrer">
        <ActionButton text={t(site[1])} />
      </a>
    )
  }
  if (error.code === ErrorCode.CONVERSATION_LIMIT) {
    return <ActionButton text="Restart" onClick={() => conversation?.reset()} />
  }
  if (error.code === ErrorCode.BARD_EMPTY_RESPONSE) {
    return (
      <a href="https://gemini.google.com" target="_blank" rel="noopener noreferrer">
        <ActionButton text="Visit gemini.google.com" />
      </a>
    )
  }
  if (error.code === ErrorCode.CHATGPT_INSUFFICIENT_QUOTA) {
    return (
      <p className="ml-2 text-secondary-text text-sm">
        {t('This usually mean you need to add a payment method to your OpenAI account, checkout: ')}
        <a
          href="https://platform.openai.com/account/billing/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenAI billing
        </a>
      </p>
    )
  }
  if (
    error.code === ErrorCode.NETWORK_ERROR ||
    (error.code === ErrorCode.UNKOWN_ERROR && error.message.includes('Failed to fetch'))
  ) {
    return (
      <div>
        <p className="ml-2 text-secondary-text text-sm">{t('Please check your network connection')}</p>
      </div>
    )
  }

  return null
}

export default ErrorAction
