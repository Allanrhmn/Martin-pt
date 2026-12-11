import React from 'react'
import { createRoot } from 'react-dom/client'
// Skrifttyperne ligger på vores egen server, så besøgendes IP ikke sendes til Google (GDPR)
import { App } from './App'
import './styles.css'
import '@fontsource-variable/funnel-display'
import '@fontsource-variable/host-grotesk'
import './buttons-glass.css'
import './typography.css'

createRoot(document.getElementById('root')!).render(<App />)
