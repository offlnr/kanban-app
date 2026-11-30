import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { ConfirmProvider } from './contexts/ConfirmContext'
import { ThemeProvider } from './contexts/ThemeContext'
import PageLoader from './components/PageLoader'
import { lazy, Suspense, type ReactNode } from 'react'

// Each page is its own chunk: the browser only downloads the code of the page being opened
const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ProjectPage = lazy(() => import('./pages/ProjectPage'))
const EdtPage = lazy(() => import('./pages/EdtPage'))
const MembersPage = lazy(() => import('./pages/MembersPage'))
const SummaryPage = lazy(() => import('./pages/SummaryPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { token, loading } = useAuth()
  if (loading) return <PageLoader />
  return token ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { token, loading } = useAuth()
  if (loading) return null
  return token ? <Navigate to="/dashboard" replace /> : <>{children}</>
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
              <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
                <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                <Route path="/projects/:id" element={<ProtectedRoute><ProjectPage /></ProtectedRoute>} />
                <Route path="/projects/:id/edt" element={<ProtectedRoute><EdtPage /></ProtectedRoute>} />
                <Route path="/projects/:id/members" element={<ProtectedRoute><MembersPage /></ProtectedRoute>} />
                <Route path="/projects/:id/summary" element={<ProtectedRoute><SummaryPage /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
              </Suspense>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}
