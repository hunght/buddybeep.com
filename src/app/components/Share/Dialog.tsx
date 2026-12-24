import { t } from 'i18next'
import { ChatMessageModel } from '~types'
import Dialog from '../Dialog'
import MarkdownView from './MarkdownView'

interface Props {
  open: boolean
  onClose: () => void
  botName: string
  messages: ChatMessageModel[]
}

const ShareDialog = (props: Props) => {
  return (
    <Dialog
      title={t('Export Markdown')}
      open={props.open}
      onClose={props.onClose}
      className="rounded-xl w-[800px] h-[440px]"
    >
      <MarkdownView botName={props.botName} messages={props.messages} />
    </Dialog>
  )
}

export default ShareDialog
