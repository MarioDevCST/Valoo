import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthPage } from "./components/auth/AuthPage.jsx";
import { AppHeader } from "./components/layout/AppHeader.jsx";
import { useAppData } from "./hooks/useAppData.js";
import { useAuth } from "./hooks/useAuth.js";
import { PayrollDetailPage } from "./pages/PayrollDetailPage.jsx";
import { PayrollReaderPage } from "./pages/PayrollReaderPage.jsx";
import { logoutUser } from "./services/authService.js";
import {
  formatSyncLabel,
  getInitials,
  getSourceText,
} from "./utils/appFormatters.js";
import "./App.css";

const navigation = [
  { to: "/dashboard", label: "Resumen", shortLabel: "RE" },
  { to: "/nominas", label: "Nominas", shortLabel: "NO" },
  { to: "/lector", label: "Analisis", shortLabel: "AN" },
  { to: "/perfil", label: "Configuracion", shortLabel: "CO" },
];

function App() {
  const { isAuthLoading, user } = useAuth();

  if (isAuthLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <AuthPage />;
  }

  return <AuthenticatedApp user={user} />;
}

function AuthenticatedApp({ user }) {
  const { appData, error, isLoading, lastSync, refreshData, source } =
    useAppData(user.uid);

  const userName =
    appData.profileDetails.employee ||
    user.displayName ||
    user.email ||
    "Usuario Valoo";
  const userRole = appData.profileDetails.role || "Usuario autenticado";

  return (
    <div className="app-shell">
      <AppHeader
        navigation={navigation}
        onSignOut={logoutUser}
        userInitials={getInitials(userName)}
        userName={userName}
        userRole={userRole}
      />
      <DataSourceBanner lastSync={lastSync} source={source} />

      <div className="app-layout app-layout-topnav">
        <main className="page-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <DashboardPage
                  appData={appData}
                  error={error}
                  isLoading={isLoading}
                />
              }
            />
            <Route
              path="/nominas"
              element={<NominasPage appData={appData} isLoading={isLoading} />}
            />
            <Route
              path="/nominas/:payrollId"
              element={<PayrollDetailPage user={user} />}
            />
            <Route
              path="/lector"
              element={
                <PayrollReaderPage onDocumentSaved={refreshData} user={user} />
              }
            />
            <Route
              path="/perfil"
              element={<PerfilPage appData={appData} isLoading={isLoading} />}
            />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function AuthLoadingScreen() {
  return (
    <div className="auth-loading-shell">
      <div className="auth-loading-card">
        <img className="auth-logo" src="/ValooLogo.png" alt="Valoo" />
        <p className="eyebrow">Autenticacion</p>
        <h1>Comprobando tu sesion</h1>
        <p className="auth-copy">
          Espera un momento mientras conectamos tu cuenta con Valoo.
        </p>
      </div>
    </div>
  );
}

function DataSourceBanner({ lastSync, source }) {
  if (source === "firebase") {
    return null;
  }

  const title =
    source === "firebase-empty"
      ? "Estas viendo datos de ejemplo"
      : "Modo demo activo";
  const description =
    source === "firebase-empty"
      ? "Todavia no hay nominas reales guardadas para este usuario, asi que la app rellena el dashboard con datos de prueba para que puedas explorarla."
      : "Firestore no ha respondido correctamente y la aplicacion se ha quedado en modo demostracion con datos ficticios.";

  return (
    <section className="demo-banner" role="status" aria-live="polite">
      <div className="demo-banner-copy">
        <span className={`sync-chip sync-chip-${source}`}>
          <span className="sync-dot" />
          {getSourceText(source)}
        </span>
        <div>
          <strong>{title}</strong>
          <p>{description}</p>
        </div>
      </div>
      <span className="demo-banner-sync">
        Ultima comprobacion: {formatSyncLabel(lastSync)}
      </span>
    </section>
  );
}

function DashboardPage({ appData, error, isLoading }) {
  const navigate = useNavigate();
  const {
    aiHighlights,
    dashboardAnalytics,
    monthlyPayrolls,
    profileDetails,
    upcomingTasks,
  } = appData;
  const latestPayroll =
    dashboardAnalytics.monthlySeries[
      dashboardAnalytics.monthlySeries.length - 1
    ] || null;
  const previousPayroll =
    dashboardAnalytics.monthlySeries[
      dashboardAnalytics.monthlySeries.length - 2
    ] || null;
  const latestDeductions = latestPayroll
    ? Math.max(latestPayroll.grossValue - latestPayroll.netValue, 0)
    : 0;
  const latestRetentionRate =
    latestPayroll?.grossValue > 0
      ? latestDeductions / latestPayroll.grossValue
      : 0;
  const netDeltaRatio =
    latestPayroll && previousPayroll && previousPayroll.netValue > 0
      ? (latestPayroll.netValue - previousPayroll.netValue) /
        previousPayroll.netValue
      : 0;
  const recentHistory = dashboardAnalytics.monthlySeries.slice(-3).reverse();

  return (
    <div className="dashboard-page">
      {error && <p className="inline-notice">{error}</p>}
      {isLoading && <p className="inline-notice">Cargando datos...</p>}

      <section className="dashboard-top-grid">
        <article className="dashboard-kpi-card dashboard-kpi-card-main">
          <span className="dashboard-kpi-label">Salario neto actual</span>
          <div className="dashboard-kpi-value-row">
            <strong>{formatCurrency(latestPayroll?.netValue || 0)}</strong>
            <span
              className={`dashboard-delta-chip ${
                netDeltaRatio >= 0
                  ? "dashboard-delta-positive"
                  : "dashboard-delta-negative"
              }`}
            >
              {formatSignedPercent(netDeltaRatio)}
            </span>
          </div>
          <p className="dashboard-kpi-subcopy">
            {latestPayroll
              ? `${latestPayroll.label} frente al mes anterior.`
              : "Todavia no hay suficiente historico."}
          </p>
        </article>

        <article className="dashboard-kpi-card dashboard-kpi-card-accent">
          <span className="dashboard-kpi-label">IRPF estimado actual</span>
          <div className="dashboard-kpi-value-row">
            <strong>{formatPercent(latestRetentionRate)}</strong>
            <span className="dashboard-check-mark">Validado</span>
          </div>
          <p className="dashboard-kpi-subcopy">
            Basado en la diferencia bruto-neto de la ultima nomina guardada.
          </p>
        </article>

        <article className="dashboard-kpi-card">
          <span className="dashboard-kpi-label">Deducciones ultimo mes</span>
          <div className="dashboard-kpi-value-row">
            <strong>{formatCurrency(latestDeductions)}</strong>
          </div>
          <p className="dashboard-kpi-subcopy">
            {latestPayroll
              ? `Detectadas en ${latestPayroll.label}.`
              : "Pendiente de detectar con tu primera nomina."}
          </p>
        </article>

        <article className="dashboard-side-card">
          <div className="dashboard-side-card-header">
            <p className="eyebrow">Carga rapida</p>
            <h3>Atajos</h3>
          </div>
          <div className="dashboard-quick-actions">
            <button
              type="button"
              className="quick-action-button"
              onClick={() => navigate("/lector")}
            >
              Subir nomina
            </button>
            <button
              type="button"
              className="quick-action-button"
              onClick={() => navigate("/nominas")}
            >
              Ver historico
            </button>
            <button
              type="button"
              className="quick-action-button"
              onClick={() => navigate("/perfil")}
            >
              Perfil
            </button>
          </div>
        </article>
      </section>

      <section className="dashboard-main-grid">
        <article className="panel dashboard-panel dashboard-panel-wide">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">Evolucion anual</p>
              <h2>Neto vs bruto</h2>
            </div>
            <span className="badge">{dashboardAnalytics.year}</span>
          </div>
          <DashboardVisuals analytics={dashboardAnalytics} />
        </article>

        <article className="panel dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">Desglose ultimo mes</p>
              <h2>Composicion</h2>
            </div>
          </div>
          <DashboardDonutCard
            company={latestPayroll?.company || ""}
            grossValue={latestPayroll?.grossValue || 0}
            netValue={latestPayroll?.netValue || 0}
            periodLabel={latestPayroll?.label || ""}
          />
        </article>

        <div className="dashboard-side-stack">
          <article className="panel dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <p className="eyebrow">Panel predictivo</p>
                <h2>Lectura rapida</h2>
              </div>
            </div>
            <div className="stack-list">
              {aiHighlights.slice(0, 2).map((highlight) => (
                <article key={highlight} className="dashboard-insight-card">
                  {highlight}
                </article>
              ))}
              {upcomingTasks.slice(0, 1).map((task) => (
                <article key={task.title} className="dashboard-insight-card">
                  <strong>{task.title}</strong>
                  <p>{task.description}</p>
                </article>
              ))}
            </div>
          </article>

          <article className="panel dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <p className="eyebrow">Historico reciente</p>
                <h2>Ultimos movimientos</h2>
              </div>
            </div>
            <div className="dashboard-history-list">
              {recentHistory.length > 0 ? (
                recentHistory.map((entry) => (
                  <div
                    key={`history-${entry.id}`}
                    className="dashboard-history-row"
                  >
                    <span className="dashboard-history-dot" />
                    <div>
                      <strong>{entry.label}</strong>
                      <p>
                        {formatCurrency(entry.netValue)} netos · {entry.company}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="note">Todavia no hay nominas recientes.</p>
              )}
            </div>
          </article>
        </div>
      </section>

      <section className="dashboard-bottom-grid">
        <article className="panel dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">Resumen del usuario</p>
              <h2>Contexto laboral</h2>
            </div>
          </div>
          <div className="dashboard-mini-stats">
            <div className="info-block">
              <span className="data-label">Empresa</span>
              <strong>
                {profileDetails.company ||
                  dashboardAnalytics.dominantCompany ||
                  "Pendiente"}
              </strong>
            </div>
            <div className="info-block">
              <span className="data-label">Puesto</span>
              <strong>{profileDetails.role || "Pendiente"}</strong>
            </div>
            <div className="info-block">
              <span className="data-label">Neto anual</span>
              <strong>{formatCurrency(dashboardAnalytics.annualNet)}</strong>
            </div>
            <div className="info-block">
              <span className="data-label">Nominas</span>
              <strong>{dashboardAnalytics.payrollCount}</strong>
            </div>
          </div>
        </article>

        <article className="panel dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">Biblioteca</p>
              <h2>Nominas recientes</h2>
            </div>
          </div>
          <div className="dashboard-compact-payrolls">
            {monthlyPayrolls.slice(0, 3).map((payroll) => (
              <button
                key={`compact-${payroll.id || payroll.period}`}
                type="button"
                className="dashboard-compact-payroll-card"
                onClick={() =>
                  payroll.id
                    ? navigate(`/nominas/${payroll.id}`)
                    : navigate("/nominas")
                }
              >
                <strong>{payroll.period}</strong>
                <span>{payroll.company}</span>
                <span>{payroll.net}</span>
              </button>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

function DashboardVisuals({ analytics }) {
  const [chartType, setChartType] = useState(() => {
    if (typeof window === "undefined") {
      return "line";
    }

    const storedValue = window.localStorage.getItem(
      "valoo-dashboard-chart-type",
    );
    return ["line", "bar", "area"].includes(storedValue) ? storedValue : "line";
  });

  useEffect(() => {
    window.localStorage.setItem("valoo-dashboard-chart-type", chartType);
  }, [chartType]);

  if (!analytics?.hasData) {
    return (
      <p className="inline-notice">
        Cuando guardes nominas validadas, aqui veras graficas de bruto, neto,
        media mensual y otros datos relevantes.
      </p>
    );
  }

  const maxChartValue = Math.max(
    ...analytics.monthlySeries.flatMap((entry) => [
      entry.grossValue,
      entry.netValue,
    ]),
    1,
  );
  const minChartValue = Math.min(
    ...analytics.monthlySeries.flatMap((entry) => [
      entry.grossValue,
      entry.netValue,
    ]),
  );
  const chartSpread = Math.max(
    maxChartValue - minChartValue,
    maxChartValue * 0.08,
    1,
  );
  const yAxisPadding = chartSpread * 0.2;
  const yAxisMin = Math.max(minChartValue - yAxisPadding, 0);
  const yAxisMax = maxChartValue + yAxisPadding;
  const yAxisRange = Math.max(yAxisMax - yAxisMin, 1);
  const compositionBase = Math.max(analytics.annualGross, 1);
  const netShare = (analytics.annualNet / compositionBase) * 100;
  const deductionsShare = (analytics.annualDeductions / compositionBase) * 100;
  const chartHeight = 260;
  const chartWidth = 620;
  const chartPadding = { top: 16, right: 18, bottom: 40, left: 92 };
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const plotBottom = chartPadding.top + plotHeight;
  const stepX =
    analytics.monthlySeries.length > 1
      ? plotWidth / (analytics.monthlySeries.length - 1)
      : 0;
  const getChartY = (value) =>
    chartPadding.top +
    plotHeight -
    ((value - yAxisMin) / yAxisRange) * plotHeight;
  const grossPoints = analytics.monthlySeries.map((entry, index) => ({
    company: entry.company,
    deductionsValue: entry.grossValue - entry.netValue,
    label: entry.label,
    value: entry.grossValue,
    x:
      analytics.monthlySeries.length > 1
        ? chartPadding.left + stepX * index
        : chartPadding.left + plotWidth / 2,
    y: getChartY(entry.grossValue),
  }));
  const netPoints = analytics.monthlySeries.map((entry, index) => ({
    company: entry.company,
    deductionsValue: entry.grossValue - entry.netValue,
    label: entry.label,
    value: entry.netValue,
    x:
      analytics.monthlySeries.length > 1
        ? chartPadding.left + stepX * index
        : chartPadding.left + plotWidth / 2,
    y: getChartY(entry.netValue),
  }));
  const lineTicks = Array.from({ length: 5 }, (_, index) => {
    const ratio = index / 4;
    const value = yAxisMax - yAxisRange * ratio;
    const y = chartPadding.top + plotHeight * ratio;

    return {
      key: `${index}-${value}`,
      label: formatAxisCurrency(value),
      y,
    };
  });
  const grossPath = grossPoints
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const netPath = netPoints
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const grossAreaPath = `${grossPath} L ${grossPoints[grossPoints.length - 1].x} ${plotBottom} L ${grossPoints[0].x} ${plotBottom} Z`;
  const netAreaPath = `${netPath} L ${netPoints[netPoints.length - 1].x} ${plotBottom} L ${netPoints[0].x} ${plotBottom} Z`;
  const groupWidth = plotWidth / Math.max(analytics.monthlySeries.length, 1);
  const barWidth = Math.min(26, groupWidth * 0.28);
  const maxDeductionsValue = Math.max(
    ...analytics.monthlySeries.map(
      (entry) => entry.grossValue - entry.netValue,
    ),
    1,
  );

  return (
    <div className="dashboard-visuals-grid">
      <article className="dashboard-visual-card">
        <div className="dashboard-visual-header">
          <div>
            <p className="eyebrow">Bruto vs neto</p>
            <h3>{analytics.year}</h3>
          </div>
          <span className="badge">
            {analytics.payrollCount} nominas del ejercicio
          </span>
        </div>

        <div
          className="chart-toggle-group"
          role="tablist"
          aria-label="Tipo de grafica"
        >
          <button
            type="button"
            className={`chart-toggle-button ${chartType === "line" ? "chart-toggle-button-active" : ""}`}
            onClick={() => setChartType("line")}
          >
            Lineas
          </button>
          <button
            type="button"
            className={`chart-toggle-button ${chartType === "bar" ? "chart-toggle-button-active" : ""}`}
            onClick={() => setChartType("bar")}
          >
            Barras
          </button>
          <button
            type="button"
            className={`chart-toggle-button ${chartType === "area" ? "chart-toggle-button-active" : ""}`}
            onClick={() => setChartType("area")}
          >
            Area
          </button>
        </div>

        <div className="bar-chart-legend">
          <span>
            <span className="legend-dot legend-dot-gross" />
            Bruto
          </span>
          <span>
            <span className="legend-dot legend-dot-net" />
            Neto
          </span>
        </div>

        <div className="trend-chart-shell">
          <svg
            className="trend-chart"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={`Grafica mensual de bruto y neto en formato ${chartType === "line" ? "lineas" : "barras"}`}
          >
            {lineTicks.map((tick) => (
              <g key={tick.key}>
                <line
                  x1={chartPadding.left}
                  y1={tick.y}
                  x2={chartWidth - chartPadding.right}
                  y2={tick.y}
                  className="trend-grid-line"
                />
                <text
                  x={chartPadding.left - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="trend-axis-label"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            <line
              x1={chartPadding.left}
              y1={chartPadding.top + plotHeight}
              x2={chartWidth - chartPadding.right}
              y2={chartPadding.top + plotHeight}
              className="trend-axis-line"
            />

            {chartType === "line" ? (
              <>
                <path d={grossPath} className="trend-line trend-line-gross" />
                <path d={netPath} className="trend-line trend-line-net" />

                {grossPoints.map((point) => (
                  <circle
                    key={`gross-${point.label}`}
                    cx={point.x}
                    cy={point.y}
                    r="4.5"
                    className="trend-point trend-point-gross"
                  />
                ))}

                {netPoints.map((point) => (
                  <circle
                    key={`net-${point.label}`}
                    cx={point.x}
                    cy={point.y}
                    r="4.5"
                    className="trend-point trend-point-net"
                  />
                ))}
              </>
            ) : chartType === "area" ? (
              <>
                <path
                  d={grossAreaPath}
                  className="trend-area trend-area-gross"
                />
                <path d={netAreaPath} className="trend-area trend-area-net" />
                <path d={grossPath} className="trend-line trend-line-gross" />
                <path d={netPath} className="trend-line trend-line-net" />
              </>
            ) : (
              analytics.monthlySeries.map((entry, index) => {
                const groupCenter =
                  chartPadding.left + groupWidth * index + groupWidth / 2;
                const grossTop = getChartY(entry.grossValue);
                const netTop = getChartY(entry.netValue);

                return (
                  <g key={entry.id}>
                    <rect
                      x={groupCenter - barWidth - 4}
                      y={grossTop}
                      width={barWidth}
                      height={Math.max(plotBottom - grossTop, 2)}
                      rx="8"
                      className="trend-bar trend-bar-gross"
                    />
                    <rect
                      x={groupCenter + 4}
                      y={netTop}
                      width={barWidth}
                      height={Math.max(plotBottom - netTop, 2)}
                      rx="8"
                      className="trend-bar trend-bar-net"
                    />
                  </g>
                );
              })
            )}

            {analytics.monthlySeries.map((entry, index) => {
              const x =
                analytics.monthlySeries.length > 1
                  ? chartPadding.left + stepX * index
                  : chartPadding.left + plotWidth / 2;

              return (
                <text
                  key={`label-${entry.id}`}
                  x={x}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className="trend-axis-label"
                >
                  {entry.label}
                </text>
              );
            })}
          </svg>
        </div>

        <div className="chart-data-table">
          {analytics.monthlySeries.map((entry) => (
            <article key={`data-${entry.id}`} className="chart-data-row">
              <div className="bar-chart-labels">
                <strong>{entry.label}</strong>
                <p>{entry.company}</p>
              </div>
              <div className="chart-data-values">
                <span>
                  Bruto
                  <strong>{formatCurrency(entry.grossValue)}</strong>
                </span>
                <span>
                  Neto
                  <strong>{formatCurrency(entry.netValue)}</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      </article>

      <article className="dashboard-visual-card">
        <div className="dashboard-visual-header">
          <div>
            <p className="eyebrow">Resumen anual</p>
            <h3>Vista agregada</h3>
          </div>
          <span className="badge">Datos acumulados</span>
        </div>

        <div className="summary-stats-grid">
          <div className="summary-stat-card">
            <span className="data-label">Bruto anual</span>
            <strong>{formatCurrency(analytics.annualGross)}</strong>
          </div>
          <div className="summary-stat-card">
            <span className="data-label">Neto anual</span>
            <strong>{formatCurrency(analytics.annualNet)}</strong>
          </div>
          <div className="summary-stat-card">
            <span className="data-label">Media neta mensual</span>
            <strong>{formatCurrency(analytics.averageNet)}</strong>
          </div>
          <div className="summary-stat-card">
            <span className="data-label">Retencion estimada</span>
            <strong>{formatPercent(analytics.averageRetentionRate)}</strong>
          </div>
        </div>

        <div className="composition-card">
          <div className="composition-bar" aria-hidden="true">
            <div
              className="composition-segment composition-segment-net"
              style={{ width: `${Math.max(netShare, 8)}%` }}
            />
            <div
              className="composition-segment composition-segment-deductions"
              style={{ width: `${Math.max(deductionsShare, 6)}%` }}
            />
          </div>

          <div className="composition-legend">
            <div>
              <span className="legend-dot legend-dot-net" />
              Neto
              <strong>{formatCurrency(analytics.annualNet)}</strong>
            </div>
            <div>
              <span className="legend-dot legend-dot-deductions" />
              Diferencia bruto-neto
              <strong>{formatCurrency(analytics.annualDeductions)}</strong>
            </div>
          </div>
        </div>

        <div className="dashboard-facts-grid">
          <div className="info-block">
            <span className="data-label">Empresa mas repetida</span>
            <strong>{analytics.dominantCompany || "Pendiente"}</strong>
          </div>
          <div className="info-block">
            <span className="data-label">Mejor mes en neto</span>
            <strong>
              {analytics.highestNetPayroll
                ? analytics.highestNetPayroll.label
                : "Pendiente"}
            </strong>
            {analytics.highestNetPayroll && (
              <p className="note">
                {formatCurrency(analytics.highestNetPayroll.netValue)}
              </p>
            )}
          </div>
        </div>

        <div className="retention-panel">
          <div className="dashboard-visual-header">
            <div>
              <p className="eyebrow">Diferencia bruto-neto</p>
              <h3>Retenciones estimadas por mes</h3>
            </div>
            <span className="badge">Comparativa mensual</span>
          </div>

          <div className="retention-list">
            {analytics.monthlySeries.map((entry) => {
              const deductionsValue = Math.max(
                entry.grossValue - entry.netValue,
                0,
              );
              const retentionRate =
                entry.grossValue > 0 ? deductionsValue / entry.grossValue : 0;

              return (
                <article
                  key={`retention-${entry.id}`}
                  className="retention-row"
                >
                  <div className="retention-row-labels">
                    <strong>{entry.label}</strong>
                    <p>{entry.company}</p>
                  </div>

                  <div className="retention-row-bar">
                    <div className="retention-track">
                      <div
                        className="retention-fill"
                        style={{
                          width: `${(deductionsValue / maxDeductionsValue) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="retention-row-values">
                    <strong>{formatCurrency(deductionsValue)}</strong>
                    <span>{formatPercent(retentionRate)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}

function DashboardDonutCard({ company, grossValue, netValue, periodLabel }) {
  const deductionsValue = Math.max(grossValue - netValue, 0);
  const totalValue = Math.max(grossValue, 1);
  const netShare = Math.max((netValue / totalValue) * 100, 0);
  const deductionsShare = Math.max((deductionsValue / totalValue) * 100, 0);
  const retentionRate = grossValue > 0 ? deductionsValue / grossValue : 0;

  return (
    <div className="dashboard-donut-card">
      <div
        className="dashboard-donut-ring"
        style={{
          background: `conic-gradient(#4f8edc 0 ${netShare}%, #7cc6c2 ${netShare}% ${Math.min(
            netShare + deductionsShare,
            100,
          )}%, rgba(226, 232, 240, 0.9) ${Math.min(
            netShare + deductionsShare,
            100,
          )}% 100%)`,
        }}
      >
        <div className="dashboard-donut-hole">
          <strong>{formatCurrency(netValue)}</strong>
          <span>Neto</span>
        </div>
      </div>

      <div className="dashboard-donut-legend">
        <div>
          <span className="legend-dot legend-dot-gross" />
          <span>Neto</span>
          <strong>{formatCurrency(netValue)}</strong>
        </div>
        <div>
          <span className="legend-dot legend-dot-deductions" />
          <span>Retencion</span>
          <strong>{formatCurrency(deductionsValue)}</strong>
        </div>
        <div>
          <span className="legend-dot legend-dot-net" />
          <span>Bruto</span>
          <strong>{formatCurrency(grossValue)}</strong>
        </div>
      </div>

      <div className="dashboard-donut-details">
        <div className="info-block">
          <span className="data-label">Periodo</span>
          <strong>{periodLabel || "Pendiente"}</strong>
        </div>
        <div className="info-block">
          <span className="data-label">Empresa</span>
          <strong>{company || "Pendiente"}</strong>
        </div>
        <div className="info-block">
          <span className="data-label">IRPF estimado</span>
          <strong>{formatPercent(retentionRate)}</strong>
        </div>
        <div className="info-block">
          <span className="data-label">Liquido</span>
          <strong>{formatCurrency(netValue)}</strong>
        </div>
      </div>
    </div>
  );
}

function NominasPage({ appData, isLoading }) {
  const { monthlyPayrolls, payrollBreakdown } = appData;
  const navigate = useNavigate();

  return (
    <div className="page-grid">
      <PageIntro
        eyebrow="Nominas"
        title="Biblioteca y seguimiento"
        description="Consulta tus documentos recientes y entra en el detalle cuando quieras revisar una nomina concreta."
      />

      <section className="panel panel-primary">
        <SectionHeading
          eyebrow="Repositorio"
          title="Nominas recientes"
          description="Listado operativo para moverte rapidamente entre tus nominas guardadas."
        />
        {isLoading && <p className="inline-notice">Cargando nominas...</p>}
        <div className="stack-list">
          {monthlyPayrolls.map((payroll) => (
            <article
              key={payroll.id || payroll.period}
              className={`payroll-card ${payroll.sourceType === "saved" ? "payroll-card-clickable" : ""}`}
              onClick={() => {
                if (payroll.sourceType === "saved" && payroll.id) {
                  navigate(`/nominas/${payroll.id}`);
                }
              }}
              onKeyDown={(event) => {
                if (
                  (event.key === "Enter" || event.key === " ") &&
                  payroll.sourceType === "saved" &&
                  payroll.id
                ) {
                  event.preventDefault();
                  navigate(`/nominas/${payroll.id}`);
                }
              }}
              role={payroll.sourceType === "saved" ? "button" : undefined}
              tabIndex={payroll.sourceType === "saved" ? 0 : undefined}
            >
              <div className="payroll-main">
                <div>
                  <h3>{payroll.period}</h3>
                  <p>{payroll.company}</p>
                </div>
                <span className="status-pill">{payroll.status}</span>
              </div>
              <div className="payroll-values">
                <div>
                  <span className="data-label">Bruto</span>
                  <strong>{payroll.gross}</strong>
                </div>
                <div>
                  <span className="data-label">Neto</span>
                  <strong>{payroll.net}</strong>
                </div>
              </div>
              <p className="note">{payroll.note}</p>
              {payroll.sourceType === "saved" && (
                <p className="note payroll-card-cta">
                  Pulsa para ver el detalle completo y el desglose de
                  incidencias.
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <SectionHeading
          eyebrow="Desglose"
          title="Vista rapida del ultimo documento"
          description="Primer bloque preparado para evolucionar hacia una lectura explicada concepto por concepto."
        />
        <div className="stack-list">
          {payrollBreakdown.map((item) => (
            <div key={item.label} className="breakdown-row">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function PerfilPage({ appData, isLoading }) {
  const { profileDetails } = appData;

  return (
    <div className="page-grid">
      <PageIntro
        eyebrow="Configuracion"
        title="Perfil laboral"
        description="Estos datos completan el contexto del usuario y ayudan a interpretar mejor tus nominas y tus resumentes."
      />

      <section className="panel panel-primary">
        <SectionHeading
          eyebrow="Perfil"
          title="Informacion relevante para interpretar tus nominas"
          description="Datos base que luego serviran para personalizar alertas, dashboards y recomendaciones."
        />
        {isLoading && <p className="inline-notice">Cargando perfil...</p>}
        <div className="profile-grid">
          <InfoBlock label="Empleado" value={profileDetails.employee} />
          <InfoBlock label="Puesto" value={profileDetails.role} />
          <InfoBlock label="Contrato" value={profileDetails.contract} />
          <InfoBlock label="Empresa" value={profileDetails.company} />
          <InfoBlock label="Banda salarial" value={profileDetails.salaryBand} />
          <InfoBlock label="Ubicacion" value={profileDetails.location} />
        </div>
      </section>

      <section className="panel">
        <SectionHeading
          eyebrow="Objetivos"
          title="Que deberia resolver la app"
          description="Resumen del valor esperado por el usuario final segun la mision definida."
        />
        <ul className="stack-list">
          {profileDetails.goals.map((goal) => (
            <li key={goal} className="list-card">
              {goal}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function PageIntro({ description, eyebrow, title }) {
  return (
    <section className="page-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </section>
  );
}

function formatPercent(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value || 0);
}

function formatSignedPercent(value) {
  const formatted = new Intl.NumberFormat("es-ES", {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "always",
  }).format(value || 0);

  return formatted.replace("\u00a0", "");
}

function formatAxisCurrency(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function InfoBlock({ label, value }) {
  return (
    <div className="info-block">
      <span className="data-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default App;
