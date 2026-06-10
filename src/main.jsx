import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.jsx'
import { DialogProvider } from './contexts/DialogContext.jsx'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  console.warn("VITE_CLERK_PUBLISHABLE_KEY is not set in environment variables");
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <DialogProvider>
      <ClerkProvider 
        publishableKey={PUBLISHABLE_KEY || ''}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        signInFallbackRedirectUrl="/"
        signUpFallbackRedirectUrl="/"
      >
        <App />
      </ClerkProvider>
    </DialogProvider>
  </StrictMode>,
)
