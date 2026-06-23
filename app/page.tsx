import Sidebar from '@/components/sidebar/Sidebar'
import ChatInterface from '@/components/chat/ChatInterface'

export default function HomePage() {
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex flex-1 flex-col min-w-0 bg-slate-900">
        <ChatInterface />
      </main>
    </div>
  )
}
