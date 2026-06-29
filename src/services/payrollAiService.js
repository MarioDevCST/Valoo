import { auth } from "../lib/firebase.js";

const aiProvider = import.meta.env.VITE_AI_PROVIDER || "gemini";
const aiModel = import.meta.env.VITE_AI_MODEL || "gemini-2.5-flash";
const aiBackendUrl = resolveAiBackendUrl();

const defaultFields = [
  "companyName",
  "employeeName",
  "period",
  "grossSalary",
  "netSalary",
  "baseSalary",
  "complements",
  "overtime",
  "irpf",
  "socialSecurity",
  "deductions",
  "devengos",
  "contractType",
  "category",
  "payrollType",
];

export function isAiConfigured() {
  return Boolean(aiBackendUrl);
}

export function getAiConfigSummary() {
  if (!isAiConfigured()) {
    return "IA no configurada";
  }

  return `${aiProvider}:${aiModel}`;
}

export async function extractPayrollDataWithAi({
  fileName,
  mimeType,
  ocrText,
}) {
  if (!isAiConfigured()) {
    throw new Error(
      "La IA no esta configurada. Define VITE_AI_BACKEND_URL y, opcionalmente, VITE_AI_PROVIDER/VITE_AI_MODEL.",
    );
  }

  const prompt = buildPrompt({ fileName, mimeType, ocrText });
  const rawResponse = await runBackendExtraction(prompt);

  const parsedPayload = parseAiPayload(rawResponse);

  return normalizeAiResult(parsedPayload, rawResponse);
}

function buildPrompt({ fileName, mimeType, ocrText }) {
  return `
Eres un asistente especializado en interpretar nominas espanolas.
Debes leer el texto OCR proporcionado y devolver exclusivamente un objeto JSON valido.
No inventes datos. Si un dato no se encuentra con claridad, devuelve cadena vacia.
Usa importes como texto con formato espanol, por ejemplo "1.234,56".
Usa porcentajes como texto, por ejemplo "15%".
Cuando detectes una discrepancia o comprobacion relevante, explicala con trazabilidad:
- indica el valor declarado que has detectado en la nomina
- indica el valor calculado por ti
- indica la diferencia
- lista exactamente los conceptos e importes que has sumado
- si puedes, incluye un fragmento breve del OCR usado como apoyo

Campos obligatorios dentro de extractedData:
${defaultFields.join(", ")}

El JSON debe seguir exactamente esta estructura:
{
  "summary": "resumen breve del documento",
  "extractedData": {
    "companyName": "",
    "employeeName": "",
    "period": "",
    "grossSalary": "",
    "netSalary": "",
    "baseSalary": "",
    "complements": "",
    "overtime": "",
    "irpf": "",
    "socialSecurity": "",
    "deductions": "",
    "devengos": "",
    "contractType": "",
    "category": "",
    "payrollType": ""
  },
  "issuesDetected": ["lista de posibles dudas o incoherencias"],
  "confidence": {
    "overall": 0.0,
    "extractedFields": 0
  },
  "consistencyChecks": [
    {
      "id": "devengos_total",
      "title": "Comprobacion de devengos",
      "status": "ok",
      "explanation": "explicacion breve y auditable de la comprobacion",
      "declaredValue": "",
      "calculatedValue": "",
      "difference": "",
      "items": [
        {
          "label": "concepto usado para la suma",
          "amount": "",
          "sourceText": "fragmento OCR opcional"
        }
      ]
    }
  ]
}

Metadatos del documento:
- fileName: ${fileName}
- mimeType: ${mimeType}

Texto OCR:
"""
${ocrText}
"""
`.trim();
}

function resolveAiBackendUrl() {
  const configuredUrl = (import.meta.env.VITE_AI_BACKEND_URL || "").trim();

  if (configuredUrl) {
    return configuredUrl;
  }

  if (import.meta.env.PROD && typeof window !== "undefined") {
    return `${window.location.origin}/api/extractPayrollData`;
  }

  return "";
}

async function runBackendExtraction(prompt) {
  const userToken = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const response = await fetch(aiBackendUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(userToken ? { Authorization: `Bearer ${userToken}` } : {}),
    },
    body: JSON.stringify({
      prompt,
      provider: aiProvider,
      model: aiModel,
    }),
  });

  if (!response.ok) {
    const errorText = await safeReadResponse(response);
    throw new Error(
      `El backend de IA ha rechazado la solicitud (${response.status}): ${errorText || "sin detalle"}.`,
    );
  }

  const payload = await response.json();
  return payload.rawResponse || payload.content || "";
}

function normalizeAiResult(parsedPayload, rawResponse) {
  const extractedData = defaultFields.reduce((result, field) => {
    result[field] = parsedPayload.extractedData?.[field] || "";
    return result;
  }, {});

  const extractedFields = Object.values(extractedData).filter(Boolean).length;
  const confidence = {
    overall: clampConfidence(
      parsedPayload.confidence?.overall ??
        extractedFields / defaultFields.length,
    ),
    extractedFields:
      parsedPayload.confidence?.extractedFields ?? extractedFields,
  };

  return {
    confidence,
    extractedData,
    issuesDetected: Array.isArray(parsedPayload.issuesDetected)
      ? parsedPayload.issuesDetected
      : [],
    consistencyChecks: Array.isArray(parsedPayload.consistencyChecks)
      ? parsedPayload.consistencyChecks
          .map(normalizeConsistencyCheck)
          .filter(Boolean)
      : [],
    rawAiResponse: rawResponse,
    summary:
      parsedPayload.summary || "Extraccion estructurada generada mediante IA.",
  };
}

function parseAiPayload(rawResponse) {
  const sanitized = rawResponse
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  return JSON.parse(sanitized);
}

async function safeReadResponse(response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function clampConfidence(value) {
  const numericValue = Number(value);

  if (Number.isNaN(numericValue)) {
    return 0;
  }

  return Math.max(0, Math.min(1, Number(numericValue.toFixed(2))));
}

function normalizeConsistencyCheck(check, index) {
  if (!check || typeof check !== "object") {
    return null;
  }

  const items = Array.isArray(check.items)
    ? check.items.map(normalizeConsistencyCheckItem).filter(Boolean)
    : [];
  const normalizedStatus = normalizeCheckStatus(check.status);

  return {
    id: sanitizeString(check.id) || `check-${index + 1}`,
    title: sanitizeString(check.title) || `Comprobacion ${index + 1}`,
    status: normalizedStatus,
    explanation: sanitizeString(check.explanation),
    declaredValue: sanitizeString(check.declaredValue),
    calculatedValue: sanitizeString(check.calculatedValue),
    difference: sanitizeString(check.difference),
    items,
  };
}

function normalizeConsistencyCheckItem(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  const label = sanitizeString(item.label);
  const amount = sanitizeString(item.amount);
  const sourceText = sanitizeString(item.sourceText);

  if (!label && !amount && !sourceText) {
    return null;
  }

  return {
    label,
    amount,
    sourceText,
  };
}

function normalizeCheckStatus(status) {
  return ["ok", "warning", "info"].includes(status) ? status : "info";
}

function sanitizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}
