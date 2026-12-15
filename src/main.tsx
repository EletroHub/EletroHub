import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'

if (!((window as any).Capacitor?.isNativePlatform?.()) && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/admin-sw.js').catch(() => undefined))

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>
)
