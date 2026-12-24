import { Component, type ReactNode } from 'react'

/** Affiche un message au lieu d'une page blanche si un écran plante. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page narrow" role="alert">
        <h1>Cette page n'a pas pu s'afficher</h1>
        <p>Rechargez la page. Si le problème continue, prévenez l'OCCE en indiquant l'écran concerné.</p>
        <button className="btn" onClick={() => window.location.reload()}>Recharger</button>
      </div>
    )
  }
}
