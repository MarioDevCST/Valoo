import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PayrollDocumentMapper } from "../components/payroll/PayrollDocumentMapper.jsx";
import {
  getAiConfigSummary,
  isAiConfigured,
} from "../services/payrollAiService.js";
import {
  isCloudinaryConfigured,
  uploadPayrollFile,
} from "../services/cloudinaryService.js";
import {
  listPayrollDocuments,
  savePayrollDocument,
} from "../services/payrollDocumentsService.js";
import {
  getPayrollTemplate,
  savePayrollTemplate,
} from "../services/payrollTemplateService.js";
import {
  createEditablePayrollData,
  processPayrollFile,
} from "../services/payrollReaderService.js";

const editableFieldLabels = {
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

export function PayrollReaderPage({ onDocumentSaved, user }) {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [isTrainingViewOpen, setIsTrainingViewOpen] = useState(false);
  const [manualRotation, setManualRotation] = useState(0);
  const [processingState, setProcessingState] = useState("idle");
  const [progressLabel, setProgressLabel] = useState("Esperando archivo");
  const [progressValue, setProgressValue] = useState(0);
  const [ocrText, setOcrText] = useState("");
  const [rawAiResponse, setRawAiResponse] = useState("");
  const [documentSummary, setDocumentSummary] = useState("");
  const [issuesDetected, setIssuesDetected] = useState([]);
  const [consistencyChecks, setConsistencyChecks] = useState([]);
  const [expandedEvidence, setExpandedEvidence] = useState({});
  const [confidence, setConfidence] = useState(null);
  const [processorLabel, setProcessorLabel] = useState("Pendiente");
  const [extractedData, setExtractedData] = useState(
    createEditablePayrollData({}),
  );
  const [editableData, setEditableData] = useState(
    createEditablePayrollData({}),
  );
  const [uploadResult, setUploadResult] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [fieldRegions, setFieldRegions] = useState({});
  const [activeField, setActiveField] = useState("companyName");
  const [templateRequest, setTemplateRequest] = useState(null);
  const [templateStatus, setTemplateStatus] = useState({
    tone: "neutral",
    message: "Sin plantilla cargada todavia.",
  });
  const [saveStatus, setSaveStatus] = useState({
    tone: "neutral",
    message: "",
  });
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadInitialDocuments() {
      try {
        const items = await listPayrollDocuments(user.uid);

        if (isMounted) {
          setDocuments(items);
        }
      } catch {
        if (isMounted) {
          setDocuments([]);
        }
      }
    }

    loadInitialDocuments();

    return () => {
      isMounted = false;
    };
  }, [user.uid]);

  const isBusy =
    processingState === "uploading" ||
    processingState === "processing" ||
    processingState === "saving";

  const confidenceLabel = useMemo(() => {
    if (!confidence) {
      return "Pendiente";
    }

    return `${Math.round(confidence.overall * 100)}%`;
  }, [confidence]);

  const loadDocuments = useCallback(async () => {
    try {
      const items = await listPayrollDocuments(user.uid);
      setDocuments(items);
    } catch {
      setDocuments([]);
    }
  }, [user.uid]);

  const mappedFieldsCount = useMemo(
    () => Object.keys(fieldRegions).length,
    [fieldRegions],
  );
  const documentStorageLabel = useMemo(() => {
    if (uploadResult?.secureUrl) {
      return "PDF real guardado para esta nomina";
    }

    if (isCloudinaryConfigured()) {
      return "PDF pendiente de subir";
    }

    return "PDF real no configurado todavia";
  }, [uploadResult]);

  const trainingCopy = useMemo(() => {
    if (mappedFieldsCount === 0) {
      return "Marca al menos un campo para empezar a entrenar la plantilla de esta empresa.";
    }

    if (mappedFieldsCount < 4) {
      return "La plantilla ya aprende algo, pero si marcas mas campos la siguiente nomina sera mucho mas precisa.";
    }

    return "Buen entrenamiento: con varios campos marcados la plantilla podra ayudarte mejor en proximas nominas.";
  }, [mappedFieldsCount]);

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    if (!isAcceptedFile(selectedFile)) {
      setPageError("Solo se permiten imagenes PNG/JPG o documentos PDF.");
      return;
    }

    setPageError("");
    setFile(selectedFile);
    setProcessingState("selected");
    setProgressLabel("Archivo preparado");
    setProgressValue(0);
    setOcrText("");
    setRawAiResponse("");
    setDocumentSummary("");
    setProcessorLabel("Pendiente");
    setIssuesDetected([]);
    setConsistencyChecks([]);
    setExpandedEvidence({});
    setConfidence(null);
    setExtractedData(createEditablePayrollData({}));
    setEditableData(createEditablePayrollData({}));
    setUploadResult(null);
    setFieldRegions({});
    setActiveField("companyName");
    setIsTrainingViewOpen(false);
    setManualRotation(0);
    setSaveStatus({
      tone: "neutral",
      message: "",
    });
    setTemplateRequest(null);
    setTemplateStatus({
      tone: "neutral",
      message: "Sin plantilla cargada todavia.",
    });
  }

  async function handleProcess() {
    if (!file) {
      return;
    }

    setPageError("");
    setProcessingState("processing");
    setProgressLabel("Preparando documento en local");
    setProgressValue(10);

    try {
      if (isCloudinaryConfigured()) {
        setProcessingState("uploading");
        setProgressLabel("Subiendo PDF real");
        setProgressValue(15);

        const uploadedDocument = await uploadPayrollFile(file, user.uid);
        setUploadResult(uploadedDocument);
      } else {
        setUploadResult({
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          publicId: "",
          resourceType: "local",
          secureUrl: "",
        });
      }

      setProcessingState("processing");

      const result = await processPayrollFile(file, ({ label, progress }) => {
        setProgressLabel(label);
        setProgressValue(progress);
      });

      setConfidence(result.confidence);
      setConsistencyChecks(result.consistencyChecks || []);
      setExpandedEvidence({});
      setIssuesDetected(result.issuesDetected);
      setOcrText(result.ocrText);
      setRawAiResponse(result.rawAiResponse || "");
      setDocumentSummary(result.summary || "");
      setProcessorLabel(result.processorLabel || "Pendiente");
      setExtractedData(result.extractedData);
      setEditableData(createEditablePayrollData(result.extractedData));
      setProgressLabel("Revision preparada");
      setProgressValue(100);
      setProcessingState("review");
      setIsTrainingViewOpen(false);
      setManualRotation(0);
      setTemplateStatus({
        tone: "neutral",
        message:
          "Puedes revisar los datos automaticos y, si quieres, entrenar esta empresa marcando zonas sobre la nomina.",
      });

      if (result.extractedData.companyName) {
        await applyStoredTemplate(result.extractedData.companyName, true);
      }
    } catch (error) {
      setProcessingState("error");
      setPageError(error.message || "No se pudo procesar la nomina.");
    }
  }

  async function handleSave() {
    if (!uploadResult) {
      setPageError("Primero debes procesar el documento.");
      return;
    }

    setProcessingState("saving");
    setPageError("");
    setSaveStatus({
      tone: "neutral",
      message: "Guardando en Firestore...",
    });

    try {
      await savePayrollDocument({
        aiMetadata: {
          configured: isAiConfigured(),
          consistencyChecks,
          model: getAiConfigSummary(),
          processor: processorLabel,
          rawResponse: rawAiResponse,
          summary: documentSummary,
        },
        confidence,
        extractedData,
        fieldRegions,
        fileName: file?.name || uploadResult.fileName,
        issuesDetected,
        ocrText,
        uploadResult,
        userId: user.uid,
        validatedData: editableData,
      });

      const templateCompanyName = resolveTemplateCompanyName(
        editableData,
        extractedData,
      );
      let saveMessage = "Nomina guardada correctamente en Firestore.";

      if (templateCompanyName && mappedFieldsCount > 0) {
        try {
          await savePayrollTemplate({
            companyName: templateCompanyName,
            fieldRegions,
            fieldValues: editableData,
            userId: user.uid,
          });
        } catch (templateError) {
          console.error(
            "Error al guardar la plantilla de nomina:",
            templateError,
          );
          setTemplateStatus({
            tone: "warning",
            message:
              "La nomina se ha guardado, pero la plantilla visual no se ha podido guardar todavia.",
          });
          saveMessage =
            "Nomina guardada en Firestore. La plantilla visual no se ha guardado.";
        }
      }

      setProcessingState("saved");
      setProgressLabel("Nomina guardada");
      setProgressValue(100);
      setSaveStatus({
        tone: "success",
        message: saveMessage,
      });
      await loadDocuments();
      onDocumentSaved?.();
    } catch (error) {
      console.error("Error al guardar la nomina en Firestore:", error);
      setProcessingState("review");
      const readableError = formatSaveError(error);
      setPageError(readableError);
      setSaveStatus({
        tone: "error",
        message: readableError,
      });
    }
  }

  function handleFieldChange(field, value) {
    setEditableData((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleRegionAssigned(field, region, detectedText) {
    setFieldRegions((current) => ({
      ...current,
      [field]: region,
    }));

    if (detectedText) {
      handleFieldChange(field, cleanMappedText(detectedText));
    }

    const nextField = Object.keys(editableFieldLabels).find(
      (item) => item !== field && !fieldRegions[item],
    );

    if (nextField) {
      setActiveField(nextField);
    }
  }

  async function applyStoredTemplate(companyName, isAutomatic = false) {
    if (!companyName.trim()) {
      setTemplateStatus({
        tone: "warning",
        message:
          "Introduce el nombre de la empresa para poder buscar una plantilla previa.",
      });
      return;
    }

    try {
      const template = await getPayrollTemplate(user.uid, companyName);

      if (
        !template?.fieldRegions ||
        Object.keys(template.fieldRegions).length === 0
      ) {
        setTemplateStatus({
          tone: "neutral",
          message: isAutomatic
            ? "No habia una plantilla guardada para esta empresa."
            : "No he encontrado una plantilla guardada para esa empresa todavia.",
        });
        return;
      }

      setFieldRegions(template.fieldRegions);
      setTemplateRequest({
        token: Date.now(),
        regions: template.fieldRegions,
      });
      setTemplateStatus({
        tone: "success",
        message: isAutomatic
          ? "He encontrado una plantilla guardada y estoy reutilizando sus zonas."
          : "Plantilla localizada. Voy a reutilizar sus zonas para rellenar los campos.",
      });
    } catch (error) {
      setTemplateStatus({
        tone: "warning",
        message:
          error.message || "No se pudo recuperar la plantilla de esta empresa.",
      });
    }
  }

  function handleTemplateAutoFillComplete(mappedValues) {
    const cleanedValues = Object.fromEntries(
      Object.entries(mappedValues)
        .map(([field, value]) => [field, cleanMappedText(value)])
        .filter(([, value]) => value),
    );

    if (Object.keys(cleanedValues).length === 0) {
      setTemplateStatus({
        tone: "warning",
        message:
          "La plantilla se ha cargado, pero no he podido leer texto util en las zonas guardadas.",
      });
      return;
    }

    setEditableData((current) => ({
      ...current,
      ...cleanedValues,
    }));
    setTemplateStatus({
      tone: "success",
      message:
        "Plantilla aplicada. Revisa los valores sugeridos y corrige lo que haga falta antes de guardar.",
    });
  }

  if (isTrainingViewOpen) {
    return (
      <div className="page-grid">
        <section className="panel panel-primary trainer-page-header">
          <div className="section-heading">
            <p className="eyebrow">Reasignacion</p>
            <h2>Entrena la plantilla visual</h2>
            <p>
              Usa esta vista solo como apoyo manual cuando la extraccion con IA
              necesite ajustes puntuales.
            </p>
          </div>

          <div className="trainer-header-actions">
            <span className="badge">Campos marcados: {mappedFieldsCount}</span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setIsTrainingViewOpen(false)}
            >
              Volver a resultados
            </button>
          </div>
        </section>

        <section className="panel trainer-page-panel">
          <div className="training-banner">
            <p>{trainingCopy}</p>
          </div>

          <div className="trainer-controls">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setManualRotation((current) => current - 90)}
            >
              Girar izquierda
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setManualRotation((current) => current + 90)}
            >
              Girar derecha
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setManualRotation(0)}
            >
              Restablecer giro
            </button>
          </div>

          <PayrollDocumentMapper
            activeField={activeField}
            autoFillRequest={templateRequest}
            className="document-mapper-expanded"
            fieldLabels={editableFieldLabels}
            fieldRegions={fieldRegions}
            file={file}
            manualRotation={manualRotation}
            onAutoFillComplete={handleTemplateAutoFillComplete}
            onFieldSelect={setActiveField}
            onRegionAssigned={handleRegionAssigned}
          />

          <div className="template-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => applyStoredTemplate(editableData.companyName)}
              disabled={processingState !== "review"}
            >
              Aplicar plantilla guardada
            </button>
            <div
              className={`inline-notice template-notice template-notice-${templateStatus.tone}`}
            >
              {templateStatus.message}
            </div>
            {saveStatus.message && (
              <div
                className={`inline-notice template-notice template-notice-${saveStatus.tone === "error" ? "warning" : saveStatus.tone}`}
              >
                {saveStatus.message}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-grid payroll-reader-grid">
      <section className="page-intro page-intro-reader">
        <p className="eyebrow">Analisis</p>
        <h1>Lector inteligente de nominas</h1>
        <p>
          Sube una nomina, extrae texto, genera una propuesta con IA y valida el
          resultado antes de guardar.
        </p>
      </section>

      <section className="panel panel-primary">
        <div className="section-heading">
          <p className="eyebrow">Lector</p>
          <h2>Sube y procesa una nomina con IA</h2>
          <p>
            El sistema extrae texto del documento, pide a la IA un JSON
            estructurado y te deja validar el resultado antes de guardarlo.
          </p>
        </div>

        <div className="reader-config-row">
          <span className="badge">
            {isAiConfigured()
              ? `IA activa · ${getAiConfigSummary()}`
              : "IA pendiente de configurar"}
          </span>
          <span className="badge">
            {"Guardado: users/{uid}/payrolls y payrollImports"}
          </span>
          <span
            className={`badge ${
              isCloudinaryConfigured() ? "badge-success" : "badge-warning"
            }`}
          >
            {isCloudinaryConfigured()
              ? "PDF real activo con Cloudinary"
              : "PDF real pendiente de configurar"}
          </span>
        </div>

        <label className="upload-dropzone">
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.pdf,application/pdf,image/png,image/jpeg"
            onChange={handleFileChange}
          />
          <span className="upload-title">
            {file ? file.name : "Selecciona una nomina en imagen o PDF"}
          </span>
          <span className="upload-copy">
            El archivo se procesa en local, se obtiene texto del PDF o imagen,
            se genera una extraccion estructurada con IA y, si Cloudinary esta
            configurado, se conserva tambien la nomina real.
          </span>
        </label>

        {file && (
          <div className="reader-actions">
            <div className="reader-progress">
              <strong>{progressLabel}</strong>
              <div className="progress-bar">
                <span style={{ width: `${progressValue}%` }} />
              </div>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={handleProcess}
              disabled={isBusy}
            >
              {isBusy ? "Procesando..." : "Procesar nomina"}
            </button>
          </div>
        )}

        {pageError && <p className="auth-error">{pageError}</p>}
      </section>

      <section className="panel reader-preview-panel">
        <div className="section-heading">
          <p className="eyebrow">Resultado</p>
          <h2>Resumen del procesamiento inteligente</h2>
          <p>
            Aqui ves el estado del pipeline de extraccion y el acceso al ajuste
            manual solo cuando haga falta.
          </p>
        </div>

        <div className="training-banner">
          <span className="badge">Campos marcados: {mappedFieldsCount}</span>
          <p>{trainingCopy}</p>
        </div>

        <div className="reader-summary-card">
          <div>
            <span className="data-label">Archivo</span>
            <strong>{file?.name || "Sin archivo seleccionado"}</strong>
          </div>
          <div>
            <span className="data-label">Confianza</span>
            <strong>{confidenceLabel}</strong>
          </div>
          <div>
            <span className="data-label">Motor</span>
            <strong>{processorLabel}</strong>
          </div>
          <div>
            <span className="data-label">Empresa</span>
            <strong>{editableData.companyName || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Periodo</span>
            <strong>{editableData.period || "Pendiente"}</strong>
          </div>
          <div>
            <span className="data-label">Documento real</span>
            <strong>{documentStorageLabel}</strong>
          </div>
        </div>

        {!isCloudinaryConfigured() && (
          <p className="inline-notice inline-notice-warning">
            El analisis funciona, pero el PDF real solo se guardara cuando
            definas `VITE_CLOUDINARY_CLOUD_NAME` y
            `VITE_CLOUDINARY_UPLOAD_PRESET` en tu `.env.local`.
          </p>
        )}

        {documentSummary && <p className="inline-notice">{documentSummary}</p>}

        {consistencyChecks.length > 0 && (
          <div className="consistency-checks">
            <div className="section-heading">
              <p className="eyebrow">Trazabilidad</p>
              <h2>Comprobaciones del documento</h2>
              <p>
                Aqui puedes ver que importes ha usado la IA cuando detecta
                discrepancias o comprobaciones relevantes.
              </p>
            </div>

            <div className="consistency-check-list">
              {consistencyChecks.map((check) => (
                <article
                  key={check.id}
                  className={`consistency-check-card consistency-check-card-${check.status}`}
                >
                  <div className="consistency-check-header">
                    <div>
                      <h3>{check.title}</h3>
                      {check.explanation && <p>{check.explanation}</p>}
                    </div>
                    <span
                      className={`badge consistency-badge consistency-badge-${check.status}`}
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

                  {check.items.length > 0 && (
                    <div className="consistency-check-items">
                      <strong>Conceptos usados en la comprobacion</strong>
                      <ul>
                        {check.items.map((item, index) => (
                          <li
                            key={`${check.id}-${item.label || "item"}-${index}`}
                          >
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
                                      `${check.id}-${index}`,
                                    )
                                  }
                                >
                                  {expandedEvidence[`${check.id}-${index}`]
                                    ? "Ocultar detalle"
                                    : "Ver detalle"}
                                </button>
                                {expandedEvidence[`${check.id}-${index}`] && (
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
          </div>
        )}

        <div className="template-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setIsTrainingViewOpen(true)}
            disabled={
              !file ||
              processingState === "processing" ||
              processingState === "uploading"
            }
          >
            Abrir reasignador visual
          </button>
          <div
            className={`inline-notice template-notice template-notice-${templateStatus.tone}`}
          >
            {templateStatus.message}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Revision</p>
          <h2>Datos extraidos</h2>
          <p>
            Confianza global: <strong>{confidenceLabel}</strong>
          </p>
        </div>

        <div className="inline-notice">
          Revisa los datos que ha propuesto la IA y corrige cualquier campo
          antes de guardar. El ajuste visual queda como soporte secundario.
        </div>

        <div className="reader-form-grid">
          {Object.entries(editableFieldLabels).map(([field, label]) => (
            <label key={field} className="auth-field">
              <span>
                {label}
                {fieldRegions[field] ? " · entrenado" : ""}
              </span>
              <input
                type="text"
                value={editableData[field] || ""}
                onChange={(event) =>
                  handleFieldChange(field, event.target.value)
                }
                disabled={processingState === "saving"}
              />
            </label>
          ))}
        </div>

        <div className="reader-actions reader-actions-bottom">
          <div className="inline-notice">
            Se prioriza la revision manual. Los valores que guardes seran los
            que has editado en este formulario, no la propuesta original de la
            IA.
          </div>
          <div className="review-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setIsTrainingViewOpen(true)}
              disabled={!file || processingState !== "review"}
            >
              Reasignar campos
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleSave}
              disabled={processingState !== "review"}
            >
              Guardar en Firestore
            </button>
          </div>
        </div>
        {saveStatus.message && (
          <div
            className={`inline-notice save-status save-status-${saveStatus.tone}`}
          >
            {saveStatus.message}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Texto base</p>
          <h2>Texto detectado del documento</h2>
          <p>Contenido base que se envia al motor de extraccion.</p>
        </div>
        <textarea
          className="ocr-textarea"
          value={ocrText}
          onChange={(event) => setOcrText(event.target.value)}
          placeholder="Aqui aparecera el texto detectado tras el procesamiento."
        />
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">IA</p>
          <h2>Respuesta estructurada del modelo</h2>
          <p>Respuesta bruta de la IA para depuracion y mejora del pipeline.</p>
        </div>
        <textarea
          className="ocr-textarea"
          value={rawAiResponse}
          onChange={(event) => setRawAiResponse(event.target.value)}
          placeholder="Aqui aparecera la respuesta JSON del modelo cuando la IA este configurada."
        />
      </section>

      <section className="panel">
        <div className="section-heading">
          <p className="eyebrow">Historial</p>
          <h2>Documentos procesados</h2>
          <p>Ultimas nominas guardadas para este usuario.</p>
        </div>

        <div className="stack-list">
          {documents.length > 0 ? (
            documents.map((item) => (
              <article
                key={item.id}
                className="payroll-card payroll-card-clickable"
                onClick={() => navigate(`/nominas/${item.id}`)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigate(`/nominas/${item.id}`);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className="payroll-main">
                  <div>
                    <h3>
                      {item.validatedData?.period || item.fileName || "Nomina"}
                    </h3>
                    <p>
                      {item.validatedData?.companyName || "Empresa pendiente"}
                    </p>
                  </div>
                  <span className="status-pill">{item.status}</span>
                </div>
                <div className="payroll-values">
                  <div>
                    <span className="data-label">Bruto</span>
                    <strong>
                      {item.validatedData?.grossSalary || "Pendiente"}
                    </strong>
                  </div>
                  <div>
                    <span className="data-label">Neto</span>
                    <strong>
                      {item.validatedData?.netSalary || "Pendiente"}
                    </strong>
                  </div>
                </div>
                <p className="note payroll-card-cta">
                  Pulsa para abrir el detalle completo de esta nomina.
                </p>
              </article>
            ))
          ) : (
            <div className="empty-state">
              Todavia no hay documentos procesados para este usuario.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function isAcceptedFile(file) {
  return (
    ["application/pdf", "image/png", "image/jpeg"].includes(file.type) ||
    /\.(pdf|png|jpg|jpeg)$/i.test(file.name)
  );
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

function toggleEvidence(setExpandedEvidence, key) {
  setExpandedEvidence((current) => ({
    ...current,
    [key]: !current[key],
  }));
}

function cleanMappedText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function resolveTemplateCompanyName(editableData, extractedData) {
  return (
    editableData.companyName?.trim() || extractedData.companyName?.trim() || ""
  );
}

function formatSaveError(error) {
  const errorCode = error?.code || "";

  if (errorCode === "permission-denied") {
    return "Firestore ha rechazado el guardado por permisos. Revisa las reglas de la base de datos.";
  }

  if (errorCode === "unauthenticated") {
    return "La sesion no es valida para guardar en Firestore. Vuelve a iniciar sesion.";
  }

  if (errorCode === "unavailable") {
    return "Firestore no esta disponible temporalmente. Intentalo de nuevo en unos segundos.";
  }

  if (errorCode === "failed-precondition") {
    return "Firestore necesita una configuracion adicional o un indice para completar la operacion.";
  }

  if (errorCode === "invalid-argument") {
    return "Firestore ha rechazado alguno de los datos enviados. Revisa los campos de la nomina.";
  }

  return error?.message || "No se pudo guardar la nomina en Firestore.";
}
