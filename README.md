# WebNominas

Aplicacion web para subir, analizar y revisar nominas con React, Vite, Firebase y extraccion asistida por IA.

## Desarrollo local

1. Instala dependencias:

```bash
npm install
```

2. Configura `.env.local` a partir de `.env.example`.

3. Arranca la app:

```bash
npm run dev
```

## IA en Vercel

La app ya incluye una API route en `api/extractPayrollData.js` para ejecutar Gemini desde Vercel sin depender de Firebase Functions.

### Variables necesarias

- En cliente:
  - `VITE_AI_PROVIDER=gemini`
  - `VITE_AI_MODEL=gemini-2.5-flash`
  - `VITE_AI_BACKEND_URL=`

- En Vercel:
  - `GEMINI_API_KEY`

### Comportamiento de la URL de IA

- Si `VITE_AI_BACKEND_URL` tiene valor, el frontend usara esa URL.
- Si esta vacia y la app esta desplegada en Vercel, usara automaticamente `/api/extractPayrollData`.

### Despliegue recomendado

1. Importa el repositorio en Vercel.
2. Añade `GEMINI_API_KEY` en `Project Settings > Environment Variables`.
3. Deja `VITE_AI_BACKEND_URL` vacia en el entorno de Vercel para usar la ruta relativa.
4. Despliega.

## Validacion

```bash
npm run lint
npm run build
```
