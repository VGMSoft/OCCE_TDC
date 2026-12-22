import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles.css'
import App from './App'
import { readEmailLink } from './lib/supabase'

readEmailLink()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* HashRouter : fonctionne sur n'importe quel hébergement statique sans configuration serveur */}
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
)
