const DEFAULT_ALLOWED_HEADERS = "Content-Type, Authorization";
const DEFAULT_ALLOWED_METHODS = "POST, OPTIONS";

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const geminiApiKey = globalThis.process?.env?.GEMINI_API_KEY || "";
    const {
      model = "gemini-2.5-flash",
      prompt,
      provider = "gemini",
    } = req.body || {};

    if (!geminiApiKey) {
      res.status(500).json({
        error: "Missing GEMINI_API_KEY in Vercel environment variables.",
      });
      return;
    }

    if (!prompt) {
      res.status(400).json({ error: "Missing prompt" });
      return;
    }

    if (provider !== "gemini") {
      res.status(400).json({
        error:
          "Por ahora el backend de IA en Vercel solo esta preparado para Gemini.",
      });
      return;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      res.status(response.status).json({
        error: errorText || "Gemini request failed",
      });
      return;
    }

    const payload = await response.json();
    const rawResponse =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("") || "";

    res.status(200).json({ rawResponse });
  } catch (error) {
    res.status(500).json({
      error: error?.message || "Unexpected Vercel backend error",
    });
  }
}

function applyCorsHeaders(req, res) {
  const origin = req.headers.origin || "*";

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", DEFAULT_ALLOWED_HEADERS);
  res.setHeader("Access-Control-Allow-Methods", DEFAULT_ALLOWED_METHODS);
  res.setHeader("Vary", "Origin");
}
