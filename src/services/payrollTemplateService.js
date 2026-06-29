import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase.js";

export async function getPayrollTemplate(userId, companyName) {
  if (!userId || !companyName) {
    return null;
  }

  const templateId = buildTemplateId(userId, companyName);
  const templateSnapshot = await getDoc(
    doc(db, "users", userId, "payrollTemplates", templateId),
  );

  if (!templateSnapshot.exists()) {
    return null;
  }

  return {
    id: templateSnapshot.id,
    ...templateSnapshot.data(),
  };
}

export async function savePayrollTemplate({
  companyName,
  fieldRegions,
  fieldValues,
  userId,
}) {
  const normalizedCompanyName = normalizeCompanyName(companyName);
  const templateId = buildTemplateId(userId, companyName);
  const payload = {
    companyName: companyName.trim(),
    companyNameNormalized: normalizedCompanyName,
    fieldRegions,
    fieldValues,
    updatedAt: serverTimestamp(),
    userId,
  };

  await setDoc(
    doc(db, "users", userId, "payrollTemplates", templateId),
    {
      ...payload,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );

  return {
    id: templateId,
    ...payload,
  };
}

function buildTemplateId(userId, companyName) {
  return `${sanitizeValue(userId)}_${sanitizeValue(normalizeCompanyName(companyName))}`;
}

function normalizeCompanyName(companyName) {
  return companyName.trim().toLowerCase().replace(/\s+/g, " ");
}

function sanitizeValue(value) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-");
}
