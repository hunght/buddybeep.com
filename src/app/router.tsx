import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  useParams,
} from '@tanstack/react-router'
import { first } from 'lodash-es'
import { BotId } from './bots'
import Layout from './components/Layout'
import { useEnabledBots } from './hooks/use-enabled-bots'
import BattlePage from './pages/BattlePage'
import BotsPage from './pages/BotsPage'
import ComparePage from './pages/ComparePage'
import DiagnosticsPage from './pages/DiagnosticsPage'
import GroupChatPage from './pages/GroupChatPage'
import PromptsPage from './pages/PromptsPage'
import SettingPage from './pages/SettingPage'
import SingleBotChatPanel from './pages/SingleBotChatPanel'

const rootRoute = createRootRoute()

const layoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  component: Layout,
  id: 'layout',
})

const indexRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: '/',
  component: () => <Navigate to="/battle" />,
})

const battleRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'battle',
  component: BattlePage,
})

const botsRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'bots',
  component: BotsPage,
})

const groupRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'group',
  component: GroupChatPage,
})

function ChatRoute() {
  const { botId } = useParams({ from: chatRoute.id })
  const bots = useEnabledBots()

  if (!botId && bots.length > 0) {
    const firstBot = first(bots)?.botId
    if (firstBot) {
      return <Navigate to="/chat/$botId" params={{ botId: firstBot }} />
    }
  } else if (botId) {
    return <SingleBotChatPanel botId={botId as BotId} agentId={null} />
  }
  return null
}

function AgentChatRoute() {
  const { botId, agentId } = useParams({ from: agentchatRoute.id })
  return <SingleBotChatPanel botId={botId as BotId} agentId={agentId} />
}

const agentchatRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'chat-agent/$agentId/$botId',
  component: AgentChatRoute,
})

const chatRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'chat/$botId',
  component: ChatRoute,
})

const compareRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'compare',
  component: ComparePage,
})

const promptsRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'prompts',
  component: PromptsPage,
})

const diagnosticsRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'diagnostics',
  component: DiagnosticsPage,
})

const settingRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: 'setting',
  component: SettingPage,
})

const routeTree = rootRoute.addChildren([
  layoutRoute.addChildren([
    indexRoute,
    battleRoute,
    botsRoute,
    groupRoute,
    agentchatRoute,
    chatRoute,
    compareRoute,
    promptsRoute,
    diagnosticsRoute,
    settingRoute,
  ]),
])

const hashHistory = createHashHistory()
const router = createRouter({ routeTree, history: hashHistory })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

export { router }
