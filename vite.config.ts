import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `vite --mode demo` serves synthetic data through the real Apps Script code (see src/mockApi.ts).
export default defineConfig(({ mode }) => ({
  base: '/job-tracker/',
  plugins: [react()],
  define: mode === 'demo' ? { 'import.meta.env.VITE_MOCK': JSON.stringify('1') } : {},
}))
