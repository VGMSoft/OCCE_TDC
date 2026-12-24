import React from 'react'
import ReactDOM from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles.css'
import Root from './Root'
import ErrorBoundary from './components/ErrorBoundary'
import { readEmailLink } from './lib/supabase'

readEmailLink()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* Navigation en #/… : fonctionne sur n'importe quel hébergement statique sans configuration serveur */}
    <ErrorBoundary><Root /></ErrorBoundary>
  </React.StrictMode>,
)
