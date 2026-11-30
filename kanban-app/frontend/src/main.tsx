import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.tsx'
import { prefetchProjectData } from './services/projectData'

// Opening a project URL directly: request its data now, in parallel with the page code
const projectMatch = window.location.pathname.match(/^\/projects\/(\d+)/)
if (projectMatch && localStorage.getItem('token')) prefetchProjectData(Number(projectMatch[1]))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
