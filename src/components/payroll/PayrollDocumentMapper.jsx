import { useEffect, useMemo, useRef, useState } from "react";
import {
  extractTextFromCanvasRegion,
  renderFilePreviewToCanvas,
} from "../../services/ocrService.js";

export function PayrollDocumentMapper({
  activeField,
  autoFillRequest,
  className = "",
  fieldLabels,
  fieldRegions,
  file,
  manualRotation = 0,
  onAutoFillComplete,
  onFieldSelect,
  onRegionAssigned,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [renderState, setRenderState] = useState("idle");
  const [pageError, setPageError] = useState("");
  const [displaySize, setDisplaySize] = useState({ height: 0, width: 0 });
  const [draftRegion, setDraftRegion] = useState(null);
  const [dragStart, setDragStart] = useState(null);

  const regions = useMemo(
    () => Object.entries(fieldRegions || {}),
    [fieldRegions],
  );

  useEffect(() => {
    async function renderPreview() {
      if (!file || !canvasRef.current) {
        setRenderState("idle");
        return;
      }

      setRenderState("rendering");
      setPageError("");

      try {
        const renderedPage = await renderFilePreviewToCanvas(
          file,
          canvasRef.current,
          manualRotation,
        );
        setDisplaySize({
          height: renderedPage.height,
          width: renderedPage.width,
        });
        setRenderState("ready");
      } catch (error) {
        setRenderState("error");
        setPageError(
          error.message ||
            "No se pudo renderizar la vista completa de la nomina.",
        );
      }
    }

    renderPreview();
  }, [file, manualRotation]);

  useEffect(() => {
    async function applyTemplateRegions() {
      if (
        !autoFillRequest?.token ||
        !canvasRef.current ||
        renderState !== "ready" ||
        !autoFillRequest.regions ||
        Object.keys(autoFillRequest.regions).length === 0
      ) {
        return;
      }

      const mappedValues = {};

      for (const [field, region] of Object.entries(autoFillRequest.regions)) {
        if (!region) {
          continue;
        }

        const text = await extractTextFromCanvasRegion(
          canvasRef.current,
          region,
        );
        mappedValues[field] = text;
      }

      onAutoFillComplete?.(mappedValues);
    }

    applyTemplateRegions();
  }, [autoFillRequest, onAutoFillComplete, renderState]);

  function updateDisplaySize() {
    if (!canvasRef.current) {
      return;
    }

    setDisplaySize({
      height: canvasRef.current.offsetHeight,
      width: canvasRef.current.offsetWidth,
    });
  }

  useEffect(() => {
    updateDisplaySize();
    window.addEventListener("resize", updateDisplaySize);

    return () => {
      window.removeEventListener("resize", updateDisplaySize);
    };
  }, [renderState]);

  function getRelativePoint(event) {
    const bounds = containerRef.current?.getBoundingClientRect();

    if (!bounds) {
      return null;
    }

    const x = clamp((event.clientX - bounds.left) / bounds.width);
    const y = clamp((event.clientY - bounds.top) / bounds.height);

    return { x, y };
  }

  function handlePointerDown(event) {
    if (renderState !== "ready" || !activeField) {
      return;
    }

    const point = getRelativePoint(event);

    if (!point) {
      return;
    }

    setDragStart(point);
    setDraftRegion({
      height: 0,
      width: 0,
      x: point.x,
      y: point.y,
    });
  }

  function handlePointerMove(event) {
    if (!dragStart) {
      return;
    }

    const point = getRelativePoint(event);

    if (!point) {
      return;
    }

    const nextRegion = buildRegion(dragStart, point);
    setDraftRegion(nextRegion);
  }

  async function handlePointerUp(event) {
    if (!dragStart || !canvasRef.current || !activeField) {
      return;
    }

    const point = getRelativePoint(event);
    const nextRegion = buildRegion(dragStart, point || dragStart);

    setDragStart(null);
    setDraftRegion(null);

    if (nextRegion.width < 0.01 || nextRegion.height < 0.01) {
      return;
    }

    const detectedText = await extractTextFromCanvasRegion(
      canvasRef.current,
      nextRegion,
    );
    onRegionAssigned?.(activeField, nextRegion, detectedText);
  }

  return (
    <div
      className={className ? `document-mapper ${className}` : "document-mapper"}
    >
      <div className="mapper-toolbar">
        <strong>Campos entrenables</strong>
        <div className="field-chip-list">
          {Object.entries(fieldLabels).map(([field, label]) => (
            <button
              key={field}
              type="button"
              className={
                activeField === field
                  ? "field-chip field-chip-active"
                  : "field-chip"
              }
              onClick={() => onFieldSelect?.(field)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="document-mapper-stage"
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        role="presentation"
      >
        {!file && (
          <div className="empty-state">
            Selecciona un archivo para mapearlo.
          </div>
        )}
        {file && (
          <>
            <canvas ref={canvasRef} className="document-mapper-canvas" />
            {regions.map(([field, region]) => (
              <div
                key={field}
                className={
                  activeField === field
                    ? "field-region field-region-active"
                    : "field-region"
                }
                style={toRegionStyle(region, displaySize)}
              >
                <span>{fieldLabels[field] || field}</span>
              </div>
            ))}
            {draftRegion && (
              <div
                className="field-region field-region-draft"
                style={toRegionStyle(draftRegion, displaySize)}
              />
            )}
          </>
        )}
      </div>

      <div className="mapper-footer">
        <p className="note">
          Arrastra sobre la nomina para asignar el campo seleccionado. Cuantos
          mas campos marques, mejor podra reutilizar la plantilla en proximas
          nominas de esta empresa.
        </p>
        {pageError && <p className="auth-error">{pageError}</p>}
      </div>
    </div>
  );
}

function buildRegion(start, end) {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  return {
    height,
    page: 1,
    width,
    x,
    y,
  };
}

function toRegionStyle(region, displaySize) {
  return {
    height: `${region.height * displaySize.height}px`,
    left: `${region.x * displaySize.width}px`,
    top: `${region.y * displaySize.height}px`,
    width: `${region.width * displaySize.width}px`,
  };
}

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}
