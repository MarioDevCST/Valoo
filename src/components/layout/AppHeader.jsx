import { NavLink } from "react-router-dom";

export function AppHeader({
  navigation,
  onSignOut,
  userName,
  userRole,
  userInitials,
}) {
  return (
    <header className="app-header">
      <div className="header-inline">
        <div className="brand-lockup brand-lockup-compact">
          <img className="brand-logo" src="/ValooLogo.png" alt="Valoo" />
          <p className="brand-name">Valoo</p>
        </div>

        <nav className="top-nav" aria-label="Secciones principales">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? "top-nav-link top-nav-link-active" : "top-nav-link"
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <div className="header-date">
            {new Date().toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </div>
          <div className="user-card">
            <div className="user-avatar">{userInitials}</div>
            <div>
              <strong>{userName}</strong>
              <p>{userRole}</p>
            </div>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={onSignOut}
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
