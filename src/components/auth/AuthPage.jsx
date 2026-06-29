import { useMemo, useState } from "react";
import {
  loginWithEmail,
  registerWithEmail,
} from "../../services/authService.js";

export function AuthPage() {
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState("");
  const [contract, setContract] = useState("");
  const [company, setCompany] = useState("");
  const [salaryBand, setSalaryBand] = useState("");
  const [location, setLocation] = useState("");
  const [goals, setGoals] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegisterMode = mode === "register";

  const helperText = useMemo(() => {
    return isRegisterMode
      ? "Crea tu usuario para guardar tus nominas y acceder siempre con tu sesion."
      : "Inicia sesion para entrar en tu espacio personal de Valoo.";
  }, [isRegisterMode]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (isRegisterMode && password !== confirmPassword) {
      setError("Las contrasenas no coinciden.");
      return;
    }

    if (password.length < 6) {
      setError("La contrasena debe tener al menos 6 caracteres.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (isRegisterMode) {
        await registerWithEmail({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          profileData: {
            employee: displayName.trim(),
            role: role.trim(),
            contract: contract.trim(),
            company: company.trim(),
            salaryBand: salaryBand.trim(),
            location: location.trim(),
            goals: goals
              .split("\n")
              .map((item) => item.trim())
              .filter(Boolean),
          },
        });
      } else {
        await loginWithEmail({
          email: email.trim(),
          password,
        });
      }
    } catch (authError) {
      setError(getAuthErrorMessage(authError?.code));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-panel auth-brand-panel">
        <div className="auth-brand-lockup">
          <img className="auth-logo" src="/ValooLogo.png" alt="Valoo" />
          <div>
            <p className="eyebrow">Acceso seguro</p>
            <h1>Entra en Valoo para gestionar tus nominas</h1>
          </div>
        </div>
        <p className="auth-copy">
          Centraliza tus documentos, entiende cada concepto y prepara una base
          segura para tus dashboards, comparativas y alertas.
        </p>
        <ul className="auth-benefits">
          <li>Sesion persistente para cada usuario.</li>
          <li>Base preparada para reglas privadas de Firestore.</li>
          <li>Acceso simple con email y contrasena.</li>
        </ul>
      </section>

      <section className="auth-panel auth-form-panel">
        <div className="auth-mode-switch">
          <button
            type="button"
            className={
              isRegisterMode
                ? "auth-mode-button"
                : "auth-mode-button auth-mode-active"
            }
            onClick={() => setMode("login")}
          >
            Entrar
          </button>
          <button
            type="button"
            className={
              isRegisterMode
                ? "auth-mode-button auth-mode-active"
                : "auth-mode-button"
            }
            onClick={() => setMode("register")}
          >
            Registrarse
          </button>
        </div>

        <div className="auth-form-copy">
          <h2>{isRegisterMode ? "Crea tu cuenta" : "Inicia sesion"}</h2>
          <p>{helperText}</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegisterMode && (
            <>
              <label className="auth-field">
                <span>Nombre</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Tu nombre"
                />
              </label>

              <label className="auth-field">
                <span>Puesto</span>
                <input
                  type="text"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="Tu puesto"
                />
              </label>

              <label className="auth-field">
                <span>Contrato</span>
                <input
                  type="text"
                  value={contract}
                  onChange={(event) => setContract(event.target.value)}
                  placeholder="Tipo de contrato"
                />
              </label>

              <label className="auth-field">
                <span>Empresa</span>
                <input
                  type="text"
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                  placeholder="Tu empresa"
                />
              </label>

              <label className="auth-field">
                <span>Banda salarial</span>
                <input
                  type="text"
                  value={salaryBand}
                  onChange={(event) => setSalaryBand(event.target.value)}
                  placeholder="Ej. 28.000 EUR bruto anual"
                />
              </label>

              <label className="auth-field">
                <span>Ubicacion</span>
                <input
                  type="text"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Ciudad"
                />
              </label>

              <label className="auth-field">
                <span>Objetivos</span>
                <textarea
                  className="ocr-textarea auth-textarea"
                  value={goals}
                  onChange={(event) => setGoals(event.target.value)}
                  placeholder="Un objetivo por linea"
                />
              </label>
            </>
          )}

          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="tu@email.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            <span>Contrasena</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimo 6 caracteres"
              autoComplete={
                isRegisterMode ? "new-password" : "current-password"
              }
              required
            />
          </label>

          {isRegisterMode && (
            <label className="auth-field">
              <span>Confirmar contrasena</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Repite la contrasena"
                autoComplete="new-password"
                required
              />
            </label>
          )}

          {error && <p className="auth-error">{error}</p>}

          <button
            type="submit"
            className="primary-button auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Procesando..."
              : isRegisterMode
                ? "Crear cuenta"
                : "Acceder"}
          </button>
        </form>
      </section>
    </div>
  );
}

function getAuthErrorMessage(code) {
  switch (code) {
    case "auth/email-already-in-use":
      return "Ese email ya esta registrado.";
    case "auth/invalid-email":
      return "El formato del email no es valido.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Las credenciales no son correctas.";
    case "auth/too-many-requests":
      return "Demasiados intentos. Prueba de nuevo en unos minutos.";
    case "auth/network-request-failed":
      return "No se pudo conectar con Firebase. Revisa tu conexion.";
    case "auth/operation-not-allowed":
      return "El proveedor Email/Password no esta habilitado en Firebase Authentication.";
    default:
      return "No se pudo completar la autenticacion.";
  }
}
