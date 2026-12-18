import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import axios from 'axios'
import './index.css'
import App from './App.tsx'
import { useAuthStore } from './store/useAuthStore'

// Kirim cookie HttpOnly (access_token & refresh_token) di setiap request
axios.defaults.withCredentials = true

let isRefreshing = false

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const url = originalRequest?.url || ''

    // Jangan loop di endpoint auth
    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !url.includes('/api/auth/login') &&
      !url.includes('/api/auth/refresh') &&
      !url.includes('/api/auth/logout')
    ) {
      originalRequest._retry = true
      if (!isRefreshing) {
        isRefreshing = true
        try {
          await axios.post('/api/auth/refresh')
          isRefreshing = false
          return axios(originalRequest)
        } catch {
          isRefreshing = false
        }
      }
      useAuthStore.getState().logout()
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
