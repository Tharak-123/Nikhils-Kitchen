import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import './index.css'
import App from './App.tsx'
import { queryClient } from './lib/queryClient'
import ClerkAuthProvider from './components/auth/ClerkAuthProvider'
import { CartProvider } from './components/CartContext'
import { FlyToCartProvider } from './components/FlyToCartLayer'
import { ThemeProvider } from './lib/theme'
import { Toaster } from './components/ui/sonner'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <ClerkAuthProvider>
              <CartProvider>
                <FlyToCartProvider>
                  <App />
                  <Toaster />
                </FlyToCartProvider>
              </CartProvider>
            </ClerkAuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </MotionConfig>
    </ThemeProvider>
  </StrictMode>,
)
