import { Outlet } from 'react-router-dom'
import Navbar from '../components/common/Navbar'
import Footer from '../components/common/Footer'
import { useScrollToHash } from '../hooks/useScrollToHash'

/**
 * Citizen shell wrapping public and citizen-facing routes.
 */
function CitizenLayout() {
  useScrollToHash()

  return (
    <div className="flex min-h-screen flex-col bg-civic-bg text-civic-text-primary">
      <Navbar />
      <main className="flex-1 bg-civic-bg text-civic-text-primary">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export default CitizenLayout
