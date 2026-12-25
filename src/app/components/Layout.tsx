import { Outlet } from '@tanstack/react-router'
import Sidebar from './Sidebar'

function Layout() {
  return (
    <main className="h-screen grid grid-cols-[auto_1fr] bg-[#f4f4f2] dark:bg-[#141416] text-primary-text">
      <Sidebar />
      <div className="p-3 h-full overflow-hidden">
        <Outlet />
      </div>
    </main>
  )
}

export default Layout
