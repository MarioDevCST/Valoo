import {
  extractPayrollDataWithAi,
  getAiConfigSummary,
  isAiConfigured,
} from "./payrollAiService.js";
import { extractTextFromFile } from "./ocrService.js";

const payrollFields = [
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

export async function processPayrollFile(file, onProgress) {
  onProgress?.({ label: "Leyendo documento", progress: 5 });
  const ocrText = await extractTextFromFile(file, (progress) => {
    onProgress?.({ label: "Aplicando OCR", progress: Math.max(10, progress) });
  });

  onProgress?.({ label: "Analizando documento con IA", progress: 85 });

  let extraction;
  let processor = "heuristic";
  let processorLabel = "Reglas locales";

  if (isAiConfigured()) {
    try {
      extraction = await extractPayrollDataWithAi({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        ocrText,
      });
      processor = "ai";
      processorLabel = `IA (${getAiConfigSummary()})`;
    } catch (error) {
      extraction = extractPayrollData(ocrText);
      extraction.issuesDetected.unshift(
        error.message ||
          "La IA no ha podido completar la extraccion. Se ha usado el parser local.",
      );
      processor = "fallback";
      processorLabel = "Fallback local tras fallo IA";
    }
  } else {
    extraction = extractPayrollData(ocrText);
    extraction.issuesDetected.unshift(
      "La IA no esta configurada todavia. Se ha usado el parser local.",
    );
  }

  onProgress?.({ label: "Preparando revision", progress: 100 });

  return {
    confidence: extraction.confidence,
    consistencyChecks: extraction.consistencyChecks || [],
    extractedData: extraction.extractedData,
    issuesDetected: extraction.issuesDetected,
    ocrText,
    processor,
    processorLabel,
    rawAiResponse: extraction.rawAiResponse || "",
    summary: extraction.summary || "",
  };
}

export function createEditablePayrollData(extractedData) {
  return payrollFields.reduce((result, field) => {
    result[field] = extractedData[field] || "";
    return result;
  }, {});
}

function extractPayrollData(rawText) {
  const text = normalizeText(rawText);
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const extractedData = {
    companyName:
      findEntityByLabel(text, ["empresa", "razon social"]) ||
      guessCompany(lines),
    employeeName:
      findEntityByLabel(text, ["trabajador", "empleado", "nombre"]) ||
      guessEmployee(lines),
    period: findPeriod(text),
    grossSalary: findAmountByKeywords(text, [
      "total devengado",
      "bruto",
      "salario bruto",
    ]),
    netSalary: findAmountByKeywords(text, [
      "liquido a percibir",
      "neto",
      "liquido",
    ]),
    baseSalary: findAmountByKeywords(text, ["salario base"]),
    complements: findAmountByKeywords(text, ["complementos", "complemento"]),
    overtime: findAmountByKeywords(text, ["horas extra", "hora extra"]),
    irpf: findPercentageByKeywords(text, ["irpf"]),
    socialSecurity: findAmountByKeywords(text, [
      "seguridad social",
      "contingencias comunes",
      "aportacion trabajador",
    ]),
    deductions: findAmountByKeywords(text, [
      "total deducciones",
      "deducciones",
    ]),
    devengos: findAmountByKeywords(text, ["total devengado", "devengos"]),
    contractType: findEntityByLabel(text, ["tipo contrato", "contrato"]),
    category: findEntityByLabel(text, ["categoria", "grupo profesional"]),
  };

  const issuesDetected = [];
  const fieldHits = Object.values(extractedData).filter(Boolean).length;

  if (!extractedData.period) {
    issuesDetected.push("No se ha detectado el periodo de la nomina.");
  }

  if (!extractedData.companyName) {
    issuesDetected.push("No se ha detectado la empresa.");
  }

  if (!extractedData.netSalary) {
    issuesDetected.push("No se ha detectado el neto.");
  }

  if (!extractedData.grossSalary && !extractedData.devengos) {
    issuesDetected.push("No se ha detectado el bruto o total devengado.");
  }

  if (rawText.trim().length < 80) {
    issuesDetected.push(
      "El OCR ha devuelto poco texto. Revisa la calidad del documento.",
    );
  }

  const confidence = {
    overall: Number((fieldHits / payrollFields.length).toFixed(2)),
    extractedFields: fieldHits,
  };

  return {
    confidence,
    extractedData,
    issuesDetected,
  };
}

function normalizeText(value) {
  return value
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n");
}

function findEntityByLabel(text, labels) {
  for (const label of labels) {
    const expression = new RegExp(
      `${escapeRegex(label)}\\s*[:.-]?\\s*([^\\n]+)`,
      "i",
    );
    const match = text.match(expression);

    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return "";
}

function findAmountByKeywords(text, labels) {
  for (const label of labels) {
    const expression = new RegExp(
      `${escapeRegex(label)}[^\\n\\d]{0,20}(-?\\d{1,3}(?:[.\\s]\\d{3})*(?:,\\d{2})|-?\\d+(?:,\\d{2}))`,
      "i",
    );
    const match = text.match(expression);

    if (match?.[1]) {
      return normalizeAmount(match[1]);
    }
  }

  return "";
}

function findPercentageByKeywords(text, labels) {
  for (const label of labels) {
    const expression = new RegExp(
      `${escapeRegex(label)}[^\\n\\d]{0,10}(\\d{1,2}(?:,\\d{1,2})?)\\s*%`,
      "i",
    );
    const match = text.match(expression);

    if (match?.[1]) {
      return `${match[1].replace(",", ".")}%`;
    }
  }

  return "";
}

function findPeriod(text) {
  const monthMatch = text.match(
    /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(\d{4})\b/i,
  );

  if (monthMatch) {
    return `${capitalize(monthMatch[1])} ${monthMatch[2]}`;
  }

  const numericMatch = text.match(/\b(0?[1-9]|1[0-2])[/-](20\d{2})\b/);

  if (numericMatch) {
    return `${numericMatch[1].padStart(2, "0")}/${numericMatch[2]}`;
  }

  return "";
}

function guessCompany(lines) {
  return lines.find((line) => /(s\.l\.|s\.a\.|sl|sa)/i.test(line)) || "";
}

function guessEmployee(lines) {
  return (
    lines.find(
      (line) =>
        /^[A-Z][A-Za-z]+\s+[A-Z][A-Za-z]+/.test(line) &&
        !/(s\.l\.|s\.a\.|nif|dni)/i.test(line),
    ) || ""
  );
}

function normalizeAmount(rawValue) {
  return rawValue.replace(/\s/g, "").replace(/\.(?=\d{3}(?:,|$))/g, "");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}
