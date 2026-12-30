import React from 'react'
import { createRoot } from 'react-dom/client'
// Skrifttyperne ligger på vores egen server, så besøgendes IP ikke sendes til Google (GDPR)
import { App } from './App'
// Loadere fra loading.io: knapper, der loader (ldButton, MIT) og spinnere (css-spinner, CC0)
import 'ldbutton/index.min.css'
import '@loadingio/css-spinner/entries/ring/index.min.css'
import '@loadingio/css-spinner/entries/ellipsis/index.min.css'
import './styles.css'
import '@fontsource-variable/funnel-display'
import '@fontsource-variable/host-grotesk'
import './banners.css'
import './typography.css'
import './client-app.css'
import './apple.css'
import './navigation.css'
import './viewbar.css'
import './calendar.css'

createRoot(document.getElementById('root')!).render(<App />)
