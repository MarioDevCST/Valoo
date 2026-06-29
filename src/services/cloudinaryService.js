const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export function isCloudinaryConfigured() {
  return Boolean(cloudName && uploadPreset);
}

function assertCloudinaryConfig() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Faltan las variables VITE_CLOUDINARY_CLOUD_NAME y VITE_CLOUDINARY_UPLOAD_PRESET.",
    );
  }
}

export async function uploadPayrollFile(file, userId) {
  assertCloudinaryConfig();

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);
  formData.append("folder", `webnominas/${userId}/payrolls`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    throw new Error("No se ha podido subir el archivo a Cloudinary.");
  }

  const payload = await response.json();

  return {
    bytes: payload.bytes,
    fileName: payload.original_filename || file.name,
    format: payload.format,
    mimeType: file.type,
    publicId: payload.public_id,
    resourceType: payload.resource_type,
    secureUrl: payload.secure_url,
  };
}
