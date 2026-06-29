import Tesseract from "tesseract.js";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo cargar la imagen."));
    };

    image.src = objectUrl;
  });
}

async function runImageOcr(imageSource, onProgress) {
  const result = await Tesseract.recognize(imageSource, "spa", {
    logger: (message) => {
      if (message.status === "recognizing text") {
        onProgress?.(Math.round(message.progress * 100));
      }
    },
  });

  return result.data.text || "";
}

async function extractTextFromPdf(file, onProgress) {
  const data = await file.arrayBuffer();
  const pdfDocument = await getDocument({ data }).promise;
  let text = "";

  for (let index = 1; index <= pdfDocument.numPages; index += 1) {
    onProgress?.(Math.round(((index - 1) / pdfDocument.numPages) * 40));
    const page = await pdfDocument.getPage(index);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();

    text += `${pageText}\n`;
  }

  if (text.trim().length > 50) {
    onProgress?.(55);
    return text.trim();
  }

  const firstPage = await pdfDocument.getPage(1);
  const viewport = firstPage.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await firstPage.render({
    canvasContext: context,
    viewport,
  }).promise;

  onProgress?.(60);
  return runImageOcr(canvas, onProgress);
}

export async function renderFilePreviewToCanvas(
  file,
  canvas,
  rotationAdjustment = 0,
) {
  const context = canvas.getContext("2d");

  if (file.type === "application/pdf") {
    const data = await file.arrayBuffer();
    const pdfDocument = await getDocument({ data }).promise;
    const firstPage = await pdfDocument.getPage(1);
    const resolvedRotation = normalizeRotation(
      (firstPage.rotate || 0) + rotationAdjustment,
    );
    const viewport = firstPage.getViewport({
      rotation: resolvedRotation,
      scale: 1.6,
    });

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    await firstPage.render({
      canvasContext: context,
      viewport,
    }).promise;

    return {
      height: canvas.height,
      page: 1,
      rotation: resolvedRotation,
      width: canvas.width,
    };
  }

  const image = await loadImage(file);
  const maxWidth = 1000;
  const scale = image.width > maxWidth ? maxWidth / image.width : 1;

  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return {
    height: canvas.height,
    page: 1,
    rotation: normalizeRotation(rotationAdjustment),
    width: canvas.width,
  };
}

export async function extractTextFromCanvasRegion(canvas, region, onProgress) {
  const cropCanvas = document.createElement("canvas");
  const cropContext = cropCanvas.getContext("2d");

  const sourceX = Math.max(0, Math.floor(region.x * canvas.width));
  const sourceY = Math.max(0, Math.floor(region.y * canvas.height));
  const sourceWidth = Math.max(1, Math.floor(region.width * canvas.width));
  const sourceHeight = Math.max(1, Math.floor(region.height * canvas.height));

  cropCanvas.width = sourceWidth;
  cropCanvas.height = sourceHeight;

  cropContext.drawImage(
    canvas,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    sourceWidth,
    sourceHeight,
  );

  const text = await runImageOcr(cropCanvas, onProgress);
  return text.trim();
}

export async function extractTextFromFile(file, onProgress) {
  if (file.type === "application/pdf") {
    return extractTextFromPdf(file, onProgress);
  }

  return runImageOcr(file, onProgress);
}

function normalizeRotation(value) {
  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}
