import { SidePanelMessageType } from '~app/types/sidePanel'

export function getLinkFromSummaryObject(summaryText: SidePanelMessageType): string {
  return summaryText.link
}
