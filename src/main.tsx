import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { captureReferralFromUrl } from './lib/referral'

// Tangkap ?ref=CODE sebelum app render (disimpan untuk pendaftaran)
captureReferralFromUrl();

// Tambahkan dark mode class ke document
const root = document.getElementById('root');
if (root) {
  root.classList.add('dark');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
