import React from 'react'
import { createRoot } from 'react-dom/client'
// Skrifttyperne ligger på vores egen server, så besøgendes IP ikke sendes til Google (GDPR)
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)
