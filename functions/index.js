import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

initializeApp();

const geminiApiKey = defineSecret("GEMINI_API_KEY");

export const extractPayrollData = onRequest(
  { cors: true, secrets: [geminiApiKey] },
  async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    try {
      const authHeader = req.get("Authorization") || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice("Bearer ".length)
        : "";

      if (!token) {
        res.status(401).json({ error: "Missing Firebase auth token" });
        return;
      }

      await getAuth().verifyIdToken(token);

      const { model = "gemini-2.5-flash", prompt, provider = "gemini" } =
        req.body || {};

      if (!prompt) {
        res.status(400).json({ error: "Missing prompt" });
        return;
      }

      if (provider !== "gemini") {
        res.status(400).json({
          error: "Por ahora el backend de IA solo esta preparado para Gemini.",
        });
        return;
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey.value()}`,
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
        error: error?.message || "Unexpected backend error",
      });
    }
  },
);
