import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPayrollDocumentDetail } from "../services/payrollDocumentsService.js";

const detailFieldLabels = {
  baseSalary: "Salario base",
  category: "Categoria",
  companyName: "Empresa",
  complements: "Complementos",
  contractType: "Tipo de contrato",
  deductions: "Deducciones",
  devengos: "Devengos",
  employeeName: "Empleado",
  grossSalary: "Bruto",
  irpf: "IRPF",
  netSalary: "Neto",
  overtime: "Horas extra",
  payrollType: "Tipo de nomina",
  period: "Periodo",
  socialSecurity: "Seguridad social",
};

export function PayrollDetailPage({ user }) {
  const { payrollId } = useParams();
  const [documentDetail, setDocumentDetail] = useState(null);
  const [expandedEvidence, setExpandedEvidence] = useState({});
  const [pageState, setPageState] = useState("loading");
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadDetail() {
      setPageState("loading");
      setPageError("");

      try {
        const detail = await getPayrollDocumentDetail(user.uid, payrollId);

        if (isMounted) {
          setDocumentDetail(detail);
          setPageState("ready");
        }
      } catch (error) {
        if (isMounted) {
          setDocumentDetail(null);
          setPageState("error");
          setPageError(
            error.message || "No se ha podido cargar el detalle de la nomina.",
          );
        }
      }
    }

    loadDetail();

    return () => {
      isMounted = false;
    };
  }, [payrollId, user.uid]);

  const displayedValues = useMemo(
    () =>
      documentDetail?.validatedData ||
      documentDetail?.importData?.validatedData ||
      documentDetail?.extractedData ||
      {},
    [documentDetail],
  );

  if (pageState === "loading") {
    return (
      <div className="page-grid">
        <section className="panel panel-primary">
          <p className="inline-notice">Cargando detalle de la nomina...</p>
        </section>
      </div>
    );
  }

  if (pageState === "error" || !documentDetail) {
    return (
      <div className="page-grid">
        <section className="panel panel-primary">
          <div className="detail-header">
            <div>
              <p className="eyebrow">Nomina</p>
              <h2>No he podido abrir el detalle</h2>
            </div>
            <Link to="/nominas" className="secondary-button detail-link-button">
              Volver a nominas
            </Link>
          </div>
          <p className="auth-error">{pageError}</p>
        </section>
      </div>
    );
  }

  const consistencyChecks = Array.isArray(documentDetail.consistencyChecks)
    ? documentDetail.consistencyChecks
    : [];
  const aiMetadata = documentDetail.importData?.aiMetadata || {};
  const documentUrl = resolveDocumentUrl(documentDetail);
  const documentMimeType = resolveDocumentMimeType(documentDetail);
  const canPreviewAsImage = documentMimeType.startsWith("image/");
  const canPreviewAsPdf =
    documentMimeType === "application/pdf" || isPdfUrl(documentUrl);

  return (
    <div className="page-grid">
      <section className="panel panel-primary">
        <div className="detail-header">
          <div>
            <p className="eyebrow">Nomina</p>
            <h2>{displayedValues.period || documentDetail.fileName || "Detalle"}</h2>
            <p>
              {displayedValues.companyName || "Empresa no indicada"} ·{" "}
              {documentDetail.status || "Pendiente"}
            </p>
          </div>

          <div className="detail-actions">
            <Link to="/nominas" className="secondary-button detail-link-button">
              Volver a nominas
            </Link>
            {documentUrl && (
              <button
                type="button"
                className="primary-button detail-link-button"
                onClick={() => {
                  window.location.assign(documentUrl);
                }}
              >
                Ver nomina real
              </button>
            )}
          </div>
        </div>

        <div className="reader-summary-card">
          <div>
            <span className="data-label">Archivo</span>
            <strong>{documentDetail.fileName || "Sin nombre"}</strong>
          </div>
          <div>
            <span className="data-label">Motor</span>
            <strong>{documentDetail.processor || aiMetadata.model || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Bruto</span>
            <strong>{displayedValues.grossSalary || displayedValues.devengos || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Neto</span>
            <strong>{displayedValues.netSalary || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Empleado</span>
            <strong>{displayedValues.employeeName || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Tipo de nomina</span>
            <strong>{displayedValues.payrollType || "Pendiente"}</strong>
          </div>
        </div>

        {aiMetadata.summary && <p className="inline-notice">{aiMetadata.summary}</p>}
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Documento real</p>
          <h2>Nomina original guardada</h2>
          <p>
            Aqui puedes revisar el archivo real asociado a esta nomina y abrirlo
            completo cuando lo necesites.
          </p>
        </div>

        {documentUrl ? (
          <div className="document-real-viewer">
            <div className="document-real-actions">
              <span className="badge">Archivo original disponible</span>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  window.location.assign(documentUrl);
                }}
              >
                Abrir archivo completo
              </button>
            </div>

            {canPreviewAsImage ? (
              <img
                className="document-real-embed document-real-image"
                src={documentUrl}
                alt={`Nomina real ${displayedValues.period || documentDetail.fileName || ""}`}
              />
            ) : canPreviewAsPdf ? (
              <iframe
                className="document-real-embed"
                src={documentUrl}
                title={`Nomina real ${displayedValues.period || documentDetail.fileName || ""}`}
              />
            ) : (
              <div className="inline-notice">
                El archivo esta guardado, pero este tipo de documento no tiene
                previsualizacion incrustada. Usa el boton para abrirlo.
              </div>
            )}
          </div>
        ) : (
          <div className="empty-state">
            Esta nomina no tiene todavia un archivo real enlazado. Si la subes
            con Cloudinary activo, aparecera aqui.
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Detalle</p>
          <h2>Comprobaciones trazables</h2>
          <p>
            Aqui solo se muestra el detalle auditable de cada comprobacion y la
            evidencia OCR queda oculta hasta que la pidas.
          </p>
        </div>

        {consistencyChecks.length > 0 ? (
          <div className="consistency-check-list">
            {consistencyChecks.map((check, index) => (
              <article
                key={check.id || `check-${index}`}
                className={`consistency-check-card consistency-check-card-${normalizeCheckStatus(check.status)}`}
              >
                <div className="consistency-check-header">
                  <div>
                    <h3>{check.title || `Comprobacion ${index + 1}`}</h3>
                    {check.explanation && <p>{check.explanation}</p>}
                  </div>
                  <span
                    className={`badge consistency-badge consistency-badge-${normalizeCheckStatus(check.status)}`}
                  >
                    {formatCheckStatusLabel(check.status)}
                  </span>
                </div>

                <div className="consistency-check-values">
                  <div>
                    <span className="data-label">Declarado</span>
                    <strong>{check.declaredValue || "No detectado"}</strong>
                  </div>
                  <div>
                    <span className="data-label">Calculado</span>
                    <strong>{check.calculatedValue || "No calculado"}</strong>
                  </div>
                  <div>
                    <span className="data-label">Diferencia</span>
                    <strong>{check.difference || "Sin diferencia"}</strong>
                  </div>
                </div>

                {Array.isArray(check.items) && check.items.length > 0 && (
                  <div className="consistency-check-items">
                    <strong>Conceptos usados</strong>
                    <ul>
                      {check.items.map((item, itemIndex) => (
                        <li key={`${check.id || index}-${itemIndex}`}>
                          <span>
                            {item.label || "Concepto sin etiqueta"}
                            {item.amount ? `: ${item.amount}` : ""}
                          </span>
                          {item.sourceText && (
                            <>
                              <button
                                type="button"
                                className="secondary-button evidence-toggle-button"
                                onClick={() =>
                                  toggleEvidence(
                                    setExpandedEvidence,
                                    `${check.id || index}-${itemIndex}`,
                                  )
                                }
                              >
                                {expandedEvidence[`${check.id || index}-${itemIndex}`]
                                  ? "Ocultar detalle"
                                  : "Ver detalle"}
                              </button>
                              {expandedEvidence[`${check.id || index}-${itemIndex}`] && (
                                <p className="note evidence-note">
                                  Fuente OCR: {item.sourceText}
                                </p>
                              )}
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            Esta nomina no tiene todavia un desglose estructurado de incidencias.
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Datos</p>
          <h2>Campos validados</h2>
          <p>Vista completa de los datos guardados para esta nomina.</p>
        </div>

        <div className="reader-form-grid">
          {Object.entries(detailFieldLabels).map(([field, label]) => (
            <div key={field} className="info-block">
              <span className="data-label">{label}</span>
              <strong>{displayedValues[field] || "Pendiente"}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Texto base</p>
          <h2>OCR del documento</h2>
          <p>Texto utilizado para construir la extraccion y las incidencias.</p>
        </div>
        <textarea className="ocr-textarea" value={documentDetail.ocrText || ""} readOnly />
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">IA</p>
          <h2>Respuesta cruda del modelo</h2>
          <p>JSON devuelto por la IA para esta nomina.</p>
        </div>
        <textarea
          className="ocr-textarea"
          value={aiMetadata.rawResponse || ""}
          readOnly
        />
      </section>
    </div>
  );
}

function normalizeCheckStatus(status) {
  return ["ok", "warning", "info"].includes(status) ? status : "info";
}

function formatCheckStatusLabel(status) {
  if (status === "ok") {
    return "OK";
  }

  if (status === "warning") {
    return "Revisar";
  }

  return "Info";
}

function resolveDocumentUrl(documentDetail) {
  return (
    documentDetail?.importData?.fileUrl ||
    documentDetail?.fileUrl ||
    ""
  );
}

function resolveDocumentMimeType(documentDetail) {
  return (
    documentDetail?.importData?.mimeType ||
    documentDetail?.mimeType ||
    guessMimeTypeFromFileName(documentDetail?.fileName || "")
  );
}

function guessMimeTypeFromFileName(fileName) {
  const normalizedName = String(fileName || "").toLowerCase();

  if (normalizedName.endsWith(".pdf")) {
    return "application/pdf";
  }

  if (/\.(png|jpg|jpeg|webp|gif)$/i.test(normalizedName)) {
    return `image/${normalizedName.split(".").pop()}`;
  }

  return "";
}

function isPdfUrl(value) {
  return /\.pdf($|\?)/i.test(String(value || ""));
}

function toggleEvidence(setExpandedEvidence, key) {
  setExpandedEvidence((current) => ({
    ...current,
    [key]: !current[key],
  }));
}
