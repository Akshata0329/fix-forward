import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastProvider } from './context/ToastContext'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/common/ProtectedRoute'
import CitizenLayout from './layouts/CitizenLayout'
import AdminLayout from './layouts/AdminLayout'
import Home from './pages/Home'
import Issues from './pages/Issues'
import IssueDetails from './pages/IssueDetails'
import ReportIssue from './pages/ReportIssue'
import Dashboard from './pages/Dashboard'
import CityPulse from './pages/CityPulse'
import Assistant from './pages/Assistant'
import Profile from './pages/Profile'
import Login from './pages/Login'
import Register from './pages/Register'
import AdminDashboard from './pages/AdminDashboard'
import AdminIssues from './pages/AdminIssues'
import AdminAnalytics from './pages/AdminAnalytics'
import AdminKnowledge from './pages/AdminKnowledge'
import NotFound from './pages/NotFound'

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<CitizenLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/issues" element={<Issues />} />
              <Route path="/issues/:id" element={<IssueDetails />} />
              <Route path="/city-pulse" element={<CityPulse />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route element={<ProtectedRoute />}>
                <Route path="/report" element={<ReportIssue />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/profile" element={<Profile />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="issues" element={<AdminIssues />} />
                <Route path="analytics" element={<AdminAnalytics />} />
                <Route path="knowledge" element={<AdminKnowledge />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
