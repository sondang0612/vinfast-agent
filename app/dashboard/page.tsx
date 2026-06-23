import Sidebar from '@/components/sidebar/Sidebar'
import Dashboard from '@/components/dashboard/Dashboard'

export default function DashboardPage() {
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex flex-1 flex-col min-w-0 bg-slate-900 overflow-hidden">
        <Dashboard />
      </main>
    </div>
  )
}
