export interface ConversationContext {
  requestParams: {
    atValue: string
    blValue?: string
  }
  contextIds: [string, string, string]
}
