import { NavLink } from 'react-router-dom'

export function AppSidebar({
  isCollapsed,
  navigation,
  onToggle,
}) {
  return (
    <aside className={isCollapsed ? 'sidebar sidebar-collapsed' : 'sidebar'}>
      <div className="sidebar-top">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggle}
          aria-label={
            isCollapsed ? 'Expandir barra lateral' : 'Ocultar barra lateral'
          }
        >
          {isCollapsed ? '>' : '<'}
        </button>
        {!isCollapsed && (
          <div>
            <p className="eyebrow">Navegacion</p>
            <p className="sidebar-copy">
              Acceso rapido a las secciones principales y futuras pantallas.
            </p>
          </div>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Secciones principales">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              isActive ? 'nav-link nav-link-active' : 'nav-link'
            }
            title={item.label}
          >
            <span className="nav-icon">{item.shortLabel}</span>
            {!isCollapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
