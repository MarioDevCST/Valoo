import {
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  orderBy,
  collection,
} from "firebase/firestore";
import {
  aiHighlights,
  dashboardMetrics,
  monthlyPayrolls,
  payrollBreakdown,
  profileDetails,
  upcomingTasks,
} from "../data/mockData.js";
import { db } from "../lib/firebase.js";

const fallbackData = {
  dashboardMetrics,
  upcomingTasks,
  aiHighlights,
  monthlyPayrolls,
  payrollBreakdown,
  profileDetails,
};

const MONTH_INDEX = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function mapSavedPayroll(data, id) {
  const values = data.validatedData || data.extractedData || {};

  return {
    id,
    importId: data.importId || "",
    period: values.period || data.fileName || `Nomina ${id}`,
    company: values.companyName || "Empresa no indicada",
    gross: values.grossSalary || values.devengos || "Pendiente",
    hasIssues:
      Array.isArray(data.issuesDetected) && data.issuesDetected.length > 0,
    net: values.netSalary || "Pendiente",
    sourceType: "saved",
    status: data.status || "Pendiente",
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() || "",
    note: values.employeeName
      ? `Documento validado por el usuario para ${values.employeeName}.`
      : "Documento validado por el usuario y disponible para revisar en detalle.",
  };
}

function mergeProfile(data) {
  return {
    ...fallbackData.profileDetails,
    ...data,
    goals:
      Array.isArray(data?.goals) && data.goals.length > 0
        ? data.goals
        : fallbackData.profileDetails.goals,
  };
}

function resolveList(remoteItems, localItems) {
  return remoteItems.length > 0 ? remoteItems : localItems;
}

function parseMoneyValue(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (!value) {
    return 0;
  }

  const sanitized = String(value)
    .replace(/EUR|€/gi, "")
    .replace(/\s+/g, "")
    .replace(/[^\d,.-]/g, "");

  if (!sanitized) {
    return 0;
  }

  const lastComma = sanitized.lastIndexOf(",");
  const lastDot = sanitized.lastIndexOf(".");
  let normalized = sanitized;

  if (lastComma !== -1 && lastDot !== -1) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";
    normalized = normalized.split(thousandsSeparator).join("");

    if (decimalSeparator === ",") {
      normalized = normalized.replace(",", ".");
    }
  } else if (lastComma !== -1) {
    normalized =
      sanitized.match(/,\d{1,2}$/) != null
        ? sanitized.replace(",", ".")
        : sanitized.replace(/,/g, "");
  } else if (lastDot !== -1) {
    normalized =
      sanitized.match(/\.\d{1,2}$/) != null
        ? sanitized
        : sanitized.replace(/\./g, "");
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function formatCompactNumber(value) {
  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: value >= 10 ? 0 : 1,
    minimumFractionDigits: value >= 10 ? 0 : 1,
  }).format(value || 0);
}

function formatPercent(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value || 0);
}

function buildPeriodMeta(period, createdAt) {
  const periodText = String(period || "").trim();
  const lowerPeriod = periodText.toLowerCase();

  const monthNameMatch = lowerPeriod.match(
    /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b.*?\b(20\d{2})\b/i,
  );

  if (monthNameMatch) {
    const monthIndex = MONTH_INDEX[monthNameMatch[1]];
    const year = Number.parseInt(monthNameMatch[2], 10);
    const date = new Date(year, monthIndex, 1);

    return {
      label: new Intl.DateTimeFormat("es-ES", {
        month: "short",
        year: "numeric",
      }).format(date),
      sortKey: year * 100 + monthIndex,
      year,
    };
  }

  const numericMonthMatch = lowerPeriod.match(
    /\b(\d{1,2})\s*[/-]\s*(20\d{2})\b/,
  );

  if (numericMonthMatch) {
    const monthIndex = Math.max(
      Number.parseInt(numericMonthMatch[1], 10) - 1,
      0,
    );
    const year = Number.parseInt(numericMonthMatch[2], 10);
    const date = new Date(year, monthIndex, 1);

    return {
      label: new Intl.DateTimeFormat("es-ES", {
        month: "short",
        year: "numeric",
      }).format(date),
      sortKey: year * 100 + monthIndex,
      year,
    };
  }

  const explicitRangeMatch = lowerPeriod.match(
    /de\s+(\d{1,2})\s+de\s+(20\d{2})/,
  );

  if (explicitRangeMatch) {
    const monthIndex = Math.max(
      Number.parseInt(explicitRangeMatch[1], 10) - 1,
      0,
    );
    const year = Number.parseInt(explicitRangeMatch[2], 10);
    const date = new Date(year, monthIndex, 1);

    return {
      label: new Intl.DateTimeFormat("es-ES", {
        month: "short",
        year: "numeric",
      }).format(date),
      sortKey: year * 100 + monthIndex,
      year,
    };
  }

  if (createdAt) {
    const date = new Date(createdAt);

    if (!Number.isNaN(date.getTime())) {
      return {
        label: new Intl.DateTimeFormat("es-ES", {
          month: "short",
          year: "numeric",
        }).format(date),
        sortKey: date.getFullYear() * 100 + date.getMonth(),
        year: date.getFullYear(),
      };
    }
  }

  return {
    label: periodText || "Sin fecha",
    sortKey: 0,
    year: null,
  };
}

function buildDashboardAnalytics(payrolls) {
  const normalizedPayrolls = payrolls
    .map((item, index) => {
      const grossValue = parseMoneyValue(item.gross);
      const netValue = parseMoneyValue(item.net);
      const periodMeta = buildPeriodMeta(item.period, item.createdAt);

      return {
        id: item.id || `${item.period || "payroll"}-${index}`,
        company: item.company || "Empresa no indicada",
        deductionsValue: Math.max(grossValue - netValue, 0),
        grossValue,
        label: periodMeta.label,
        netValue,
        period: item.period || periodMeta.label,
        sortKey: periodMeta.sortKey || index,
        status: item.status || "Pendiente",
        year: periodMeta.year,
      };
    })
    .filter((item) => item.grossValue > 0 || item.netValue > 0);

  if (normalizedPayrolls.length === 0) {
    return {
      annualDeductions: 0,
      annualGross: 0,
      annualNet: 0,
      averageNet: 0,
      averageRetentionRate: 0,
      dominantCompany: "",
      hasData: false,
      highestNetPayroll: null,
      monthlySeries: [],
      payrollCount: 0,
      year: new Date().getFullYear(),
    };
  }

  const availableYears = normalizedPayrolls
    .map((item) => item.year)
    .filter((year) => Number.isInteger(year));
  const targetYear =
    availableYears.length > 0
      ? Math.max(...availableYears)
      : new Date().getFullYear();
  const yearlyPayrolls = normalizedPayrolls
    .filter((item) => item.year === targetYear || availableYears.length === 0)
    .sort((left, right) => left.sortKey - right.sortKey);
  const annualGross = yearlyPayrolls.reduce(
    (total, item) => total + item.grossValue,
    0,
  );
  const annualNet = yearlyPayrolls.reduce(
    (total, item) => total + item.netValue,
    0,
  );
  const annualDeductions = Math.max(annualGross - annualNet, 0);
  const payrollCount = yearlyPayrolls.length;
  const averageNet = payrollCount > 0 ? annualNet / payrollCount : 0;
  const averageRetentionRate =
    annualGross > 0 ? annualDeductions / annualGross : 0;
  const highestNetPayroll = yearlyPayrolls.reduce(
    (current, item) =>
      item.netValue > (current?.netValue || 0) ? item : current,
    null,
  );
  const companyCounts = yearlyPayrolls.reduce((accumulator, item) => {
    accumulator[item.company] = (accumulator[item.company] || 0) + 1;
    return accumulator;
  }, {});
  const dominantCompany =
    Object.entries(companyCounts).sort(
      (left, right) => right[1] - left[1],
    )[0]?.[0] || "";

  return {
    annualDeductions,
    annualGross,
    annualNet,
    averageNet,
    averageRetentionRate,
    dominantCompany,
    hasData: true,
    highestNetPayroll,
    monthlySeries: yearlyPayrolls,
    payrollCount,
    year: targetYear,
  };
}

function buildDashboardMetrics(analytics) {
  if (!analytics.hasData) {
    return [
      {
        label: "Bruto acumulado",
        value: formatCurrency(0),
        detail: "Sube tu primera nomina para empezar a ver tendencias.",
      },
      {
        label: "Neto acumulado",
        value: formatCurrency(0),
        detail: "Aparecera cuando guardes al menos una nomina validada.",
      },
      {
        label: "Nominas analizadas",
        value: "0",
        detail: "Todavia no hay suficiente historico para mostrar resumen.",
      },
      {
        label: "Retencion estimada",
        value: formatPercent(0),
        detail: "Se calcula como la diferencia entre bruto y neto guardados.",
      },
    ];
  }

  return [
    {
      label: `Bruto acumulado ${analytics.year}`,
      value: formatCurrency(analytics.annualGross),
      detail: `${analytics.payrollCount} nominas guardadas en el ejercicio actual.`,
    },
    {
      label: `Neto acumulado ${analytics.year}`,
      value: formatCurrency(analytics.annualNet),
      detail: `Media mensual aproximada de ${formatCurrency(analytics.averageNet)}.`,
    },
    {
      label: "Nominas analizadas",
      value: formatCompactNumber(analytics.payrollCount),
      detail: analytics.dominantCompany
        ? `Empresa principal: ${analytics.dominantCompany}.`
        : "Sin empresa principal detectada todavia.",
    },
    {
      label: "Retencion estimada",
      value: formatPercent(analytics.averageRetentionRate),
      detail: `${formatCurrency(analytics.annualDeductions)} entre deducciones y cotizaciones estimadas.`,
    },
  ];
}

function buildAiHighlights(analytics) {
  if (!analytics.hasData) {
    return [
      "Todavia no hay nominas suficientes para generar conclusiones visuales fiables.",
      "En cuanto guardes documentos validados, veras comparativas de bruto, neto y evolucion mensual.",
      "La informacion del dashboard se basa en los valores finales revisados por el usuario.",
    ];
  }

  const highlights = [
    `Has acumulado ${formatCurrency(analytics.annualNet)} netos y ${formatCurrency(analytics.annualGross)} brutos en ${analytics.year}.`,
    `La retencion estimada del ejercicio se situa en ${formatPercent(analytics.averageRetentionRate)} sobre el bruto guardado.`,
  ];

  if (analytics.highestNetPayroll) {
    highlights.push(
      `El mejor neto registrado es ${formatCurrency(analytics.highestNetPayroll.netValue)} en ${analytics.highestNetPayroll.label}.`,
    );
  }

  return highlights;
}

export async function fetchAppData(userId) {
  try {
    const [profileSnapshot, payrollDocumentsSnapshot] = await Promise.all([
      userId
        ? getDoc(doc(db, "users", userId))
        : Promise.resolve({ exists: () => false }),
      userId
        ? getDocs(
            query(
              collection(db, "users", userId, "payrolls"),
              orderBy("createdAt", "desc"),
              limit(12),
            ),
          )
        : Promise.resolve({ docs: [] }),
    ]);

    const remotePayrollDocuments = payrollDocumentsSnapshot.docs.map((item) =>
      mapSavedPayroll(item.data(), item.id),
    );
    const dashboardAnalytics = buildDashboardAnalytics(
      resolveList(remotePayrollDocuments, fallbackData.monthlyPayrolls),
    );
    const hasRemoteData =
      remotePayrollDocuments.length > 0 || profileSnapshot.exists();

    return {
      data: {
        dashboardAnalytics,
        dashboardMetrics: buildDashboardMetrics(dashboardAnalytics),
        upcomingTasks: fallbackData.upcomingTasks,
        aiHighlights: buildAiHighlights(dashboardAnalytics),
        monthlyPayrolls: resolveList(
          remotePayrollDocuments,
          fallbackData.monthlyPayrolls,
        ),
        payrollBreakdown: fallbackData.payrollBreakdown,
        profileDetails: profileSnapshot.exists()
          ? mergeProfile(profileSnapshot.data())
          : fallbackData.profileDetails,
      },
      source: hasRemoteData ? "firebase" : "firebase-empty",
      error: null,
      syncedAt: new Date().toISOString(),
    };
  } catch {
    return {
      data: fallbackData,
      source: "demo",
      error:
        "No se ha podido leer Firestore todavia. La app sigue operativa con datos de ejemplo.",
      syncedAt: new Date().toISOString(),
    };
  }
}
