import type { ReactNode } from 'react'
import type { JSX } from 'react'
import { BadgeCheck } from 'lucide-react'
import senaLogo from '../../assets/sena-logo.png'

interface AuthTemplateProps {
  children: ReactNode
}

export function AuthTemplate({ children }: AuthTemplateProps): JSX.Element {
  return (
    <main className="auth-screen">
      <section className="auth-brand-panel" aria-label="Zona Fashion">
        <div className="brand-lockup">
          <div className="brand-symbol"><img src={senaLogo} alt="SENA" width={27} height={27} /></div>
          <span>ZONA <strong>FASHION</strong></span>
        </div>
        <div className="brand-message">
          <span className="eyebrow">GESTIÓN INTEGRAL DE TIENDA</span>
          <h1>Todo tu negocio,<br /><em>en un solo lugar.</em></h1>
          <p>Administra inventario, ventas y operación diaria desde una plataforma diseñada para tu tienda.</p>
        </div>
        <div className="brand-bottom">
          <BadgeCheck size={17} /> <span>Acceso seguro para el equipo de trabajo</span>
        </div>
        <div className="brand-decoration brand-decoration-one" />
        <div className="brand-decoration brand-decoration-two" />
      </section>

      <section className="auth-content-panel">
        <div className="auth-content">
          <div className="mobile-brand brand-lockup">
            <div className="brand-symbol"><img src={senaLogo} alt="SENA" width={23} height={23} /></div>
            <span>ZONA <strong>FASHION</strong></span>
          </div>
          {children}
          <p className="auth-footer">ZONA FASHION · Sistema de gestión de escritorio</p>
        </div>
      </section>
    </main>
  )
}
