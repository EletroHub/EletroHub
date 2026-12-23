import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'

if (!((window as any).Capacitor?.isNativePlatform?.()) && 'serviceWorker' in navigator) window.addEventListener('load', () => {
  const adminBuild = import.meta.env.VITE_APP_MODE === 'admin'
  if (adminBuild) {
    void navigator.serviceWorker.register('/admin-sw.js', { scope: '/' }).catch(() => undefined)
  } else {
    void navigator.serviceWorker.register('/student-sw.js', { scope: '/' }).catch(() => undefined)
    void navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' }).catch(() => undefined)
    void navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin-app' }).catch(() => undefined)
  }
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>
)
