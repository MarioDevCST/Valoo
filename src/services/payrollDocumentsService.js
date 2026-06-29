import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  orderBy,
} from "firebase/firestore";
import { db } from "../lib/firebase.js";

export async function savePayrollDocument({
  aiMetadata,
  confidence,
  extractedData,
  fieldRegions,
  fileName,
  issuesDetected,
  ocrText,
  uploadResult,
  userId,
  validatedData,
}) {
  const payrollValues = validatedData || extractedData || {};
  const uploadMeta = uploadResult || {};
  const importsCollection = collection(db, "users", userId, "payrollImports");
  const payrollsCollection = collection(db, "users", userId, "payrolls");

  const importPayload = {
    aiMetadata,
    confidence,
    createdAt: serverTimestamp(),
    extractedData,
    fieldRegions,
    fileName,
    fileUrl: uploadMeta.secureUrl || "",
    issuesDetected,
    mimeType: uploadMeta.mimeType || "",
    ocrText,
    publicId: uploadMeta.publicId || "",
    resourceType: uploadMeta.resourceType || "",
    status: "validado",
    updatedAt: serverTimestamp(),
    userId,
    validatedData,
  };

  const importRef = await addDoc(importsCollection, importPayload);
  const payrollPayload = {
    companyName: payrollValues.companyName || "",
    companyNameNormalized: normalizeValue(payrollValues.companyName),
    confidence,
    createdAt: serverTimestamp(),
    employeeName: payrollValues.employeeName || "",
    fileName,
    fileUrl: uploadMeta.secureUrl || "",
    grossSalary: payrollValues.grossSalary || payrollValues.devengos || "",
    importId: importRef.id,
    issuesDetected,
    netSalary: payrollValues.netSalary || "",
    payrollType: payrollValues.payrollType || "",
    period: payrollValues.period || "",
    processor: aiMetadata?.processor || "unknown",
    status: "validado",
    updatedAt: serverTimestamp(),
    userId,
    validatedData,
  };

  const payrollRef = await addDoc(payrollsCollection, payrollPayload);

  return {
    id: payrollRef.id,
    importId: importRef.id,
    ...payrollPayload,
  };
}

export async function listPayrollDocuments(userId) {
  const documentsQuery = query(
    collection(db, "users", userId, "payrolls"),
    orderBy("createdAt", "desc"),
    limit(20),
  );
  const snapshot = await getDocs(documentsQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .sort((left, right) => {
      const leftValue = left.createdAt?.seconds || 0;
      const rightValue = right.createdAt?.seconds || 0;
      return rightValue - leftValue;
    });
}

export async function getPayrollDocumentDetail(userId, payrollId) {
  const payrollSnapshot = await getDoc(doc(db, "users", userId, "payrolls", payrollId));

  if (!payrollSnapshot.exists()) {
    throw new Error("No se ha encontrado la nomina solicitada.");
  }

  const payrollData = payrollSnapshot.data();
  let importData = null;

  if (payrollData.importId) {
    const importSnapshot = await getDoc(
      doc(db, "users", userId, "payrollImports", payrollData.importId),
    );

    if (importSnapshot.exists()) {
      importData = importSnapshot.data();
    }
  }

  return {
    id: payrollSnapshot.id,
    ...payrollData,
    importData,
    consistencyChecks: resolveConsistencyChecks(importData),
    extractedData: importData?.extractedData || {},
    ocrText: importData?.ocrText || "",
  };
}

function normalizeValue(value) {
  return value?.trim().toLowerCase().replace(/\s+/g, " ") || "";
}

function resolveConsistencyChecks(importData) {
  const directChecks = importData?.aiMetadata?.consistencyChecks;

  if (Array.isArray(directChecks) && directChecks.length > 0) {
    return directChecks;
  }

  const rawResponse = importData?.aiMetadata?.rawResponse;

  if (!rawResponse) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawResponse);
    return Array.isArray(parsed.consistencyChecks) ? parsed.consistencyChecks : [];
  } catch {
    return [];
  }
}
