# Lector de Nominas

## Objetivo

Permitir que el usuario suba una imagen o PDF de una nomina para que la aplicacion extraiga automaticamente sus datos principales, los presente de forma comprensible y permita revisarlos antes de guardarlos.

La meta del MVP no es dar por valido automaticamente todo el documento, sino acelerar la carga de informacion y ayudar al usuario a entenderla.

## Enfoque elegido para el MVP

Por ahora, la feature se implementara con este flujo:

1. El usuario sube una imagen o PDF de la nomina.
2. El archivo se almacena en Cloudinary.
3. El sistema aplica OCR sobre la imagen o el documento.
4. El texto obtenido se transforma en datos estructurados de nomina.
5. El usuario revisa el resultado y corrige lo necesario.
6. La app guarda los datos validados en Firestore.

## Que es OCR en este contexto

OCR significa Reconocimiento Optico de Caracteres.

En esta feature, OCR es la capa que convierte el contenido visual de una nomina en texto legible por la aplicacion.

Ejemplo:

- En la imagen puede aparecer `Salario base 1.450,00`, `IRPF 12%` y `Liquido a percibir 1.286,43`.
- El OCR convierte eso en texto utilizable.
- Despues, otra capa interpreta ese texto y lo convierte en campos concretos.

Importante:

- OCR si lee texto desde imagen o PDF escaneado.
- OCR no entiende por si solo el significado de cada campo.
- Por eso necesitaremos una fase posterior de parsing, extraccion y validacion.

## Flujo funcional propuesto

### Paso 1. Carga del documento

El usuario podra:

- Subir una imagen en formato JPG o PNG.
- Subir un PDF.

La UI deberia permitir:

- Arrastrar y soltar archivo.
- Seleccionar archivo manualmente.
- Ver estado de carga.
- Ver una miniatura o nombre del documento.

### Paso 2. Almacenamiento temporal en Cloudinary

Cloudinary se utilizara para:

- Guardar la imagen o PDF original.
- Obtener una URL segura del archivo.
- Facilitar futuras previsualizaciones en la app.

Motivo de esta decision:

- Permite evitar Firebase Storage en esta primera etapa.
- Facilita iterar rapido con un coste bajo o gratuito al principio.

### Paso 3. Extraccion de texto con OCR

Una vez disponible el archivo, se aplicara OCR para obtener texto bruto.

Opciones posibles:

- OCR en cliente para primeras pruebas.
- OCR desde backend o servicio externo en una siguiente fase.

Por ahora, la decision de producto es reservar esta feature con arquitectura compatible con OCR, aunque el proveedor exacto puede definirse despues.

### Paso 4. Interpretacion del texto

Despues del OCR, una capa de extraccion debera mapear el texto a un esquema fijo.

Campos iniciales recomendados:

- `companyName`
- `employeeName`
- `period`
- `grossSalary`
- `netSalary`
- `baseSalary`
- `complements`
- `overtime`
- `irpf`
- `socialSecurity`
- `deductions`
- `devengos`
- `contractType`
- `category`

### Paso 5. Revision manual

El usuario no deberia guardar directamente el resultado automatico como dato final sin revisarlo.

La UI deberia mostrar:

- Documento original o su preview.
- Texto o datos extraidos.
- Campos editables.
- Avisos cuando haya baja confianza o datos incompletos.

### Paso 6. Guardado en Firestore

Una vez revisado, la app guardara en Firestore:

- Los datos estructurados finales.
- El estado del proceso.
- La referencia al archivo en Cloudinary.
- El texto OCR si decidimos conservarlo.
- La trazabilidad entre extraccion automatica y dato validado.

## Arquitectura conceptual

### Cliente web

Responsabilidades:

- Subir archivo.
- Mostrar progreso.
- Lanzar el procesamiento.
- Mostrar pantalla de revision.
- Guardar el resultado final.

### Cloudinary

Responsabilidades:

- Almacenar imagen o PDF.
- Devolver URL del recurso.
- Servir preview del documento.

### OCR

Responsabilidades:

- Leer texto desde la imagen o PDF.
- Devolver texto bruto o bloques textuales.

### Capa de extraccion

Responsabilidades:

- Convertir texto bruto en un JSON consistente.
- Normalizar importes, porcentajes y fechas.
- Detectar posibles inconsistencias.

### Firestore

Responsabilidades:

- Guardar los datos finales de nomina.
- Registrar el estado del procesamiento.
- Asociar cada documento al usuario autenticado.

## Modelo de datos propuesto para la feature

Coleccion sugerida: `payrollDocuments`

Campos base:

- `userId`
- `fileUrl`
- `publicId`
- `mimeType`
- `status`
- `ocrText`
- `extractedData`
- `validatedData`
- `confidence`
- `issuesDetected`
- `createdAt`
- `updatedAt`

Estados recomendados:

- `subido`
- `procesando`
- `pendiente_revision`
- `validado`
- `error`

### extractedData

Debe contener el resultado automatico de la lectura.

### validatedData

Debe contener la version final confirmada por el usuario.

### issuesDetected

Puede incluir avisos como:

- No se detecta el periodo.
- Neto no cuadra con devengos y deducciones.
- Falta empresa.
- OCR de baja calidad.

## UX recomendada

La experiencia ideal del MVP deberia ser:

1. El usuario sube una nomina.
2. La app muestra estado `procesando`.
3. Se presenta una vista con:
   - Documento original.
   - Datos extraidos.
   - Campos editables.
4. El usuario corrige si hace falta.
5. Pulsa `Confirmar y guardar`.

Pantallas o bloques recomendados:

- Zona de subida.
- Indicador de procesamiento.
- Vista lado a lado con documento y formulario.
- Mensajes de confianza o errores.
- Confirmacion final.

## Validaciones importantes

La feature debe validar al menos:

- Que el archivo sea imagen o PDF permitido.
- Que exista un usuario autenticado.
- Que el documento pertenezca al usuario que lo sube.
- Que los importes numericos tengan formato valido.
- Que el neto tenga coherencia con devengos y deducciones cuando sea posible.

## Riesgos conocidos

- Las nominas tienen formatos muy distintos segun la empresa.
- El OCR puede fallar con fotos oscuras, torcidas o borrosas.
- Un PDF puede tener texto real o ser solo una imagen escaneada.
- Hay datos sensibles que requieren cuidado en acceso y persistencia.
- La extraccion automatica puede confundir conceptos similares.

## Principios de implementacion

- No considerar nunca la extraccion automatica como verdad final sin revision.
- Trabajar siempre con un esquema fijo de datos.
- Marcar campos dudosos o incompletos.
- Mantener trazabilidad entre archivo, OCR y datos validados.
- Diseñar la feature para poder cambiar de proveedor OCR sin rehacer toda la app.

## Fases recomendadas

### Fase 1. MVP funcional

- Subida a Cloudinary.
- OCR basico.
- Extraccion inicial de campos clave.
- Revision manual.
- Guardado en Firestore.

### Fase 2. Mejora de precision

- Reglas de validacion.
- Normalizacion de conceptos.
- Deteccion de errores frecuentes.
- Mejor feedback de confianza.

### Fase 3. Evolucion de producto

- Comparador entre nominas de distintos meses.
- Alertas de diferencias.
- Dashboard con evolucion de neto, bruto e IRPF.
- Explicacion guiada de conceptos para el usuario.

## Decision actual

Se aprueba avanzar con el enfoque:

- `Cloudinary` para almacenar imagenes y documentos.
- `OCR` para convertir el documento en texto.
- `Extraccion estructurada` para convertir el texto en datos.
- `Revision manual` antes de guardar.
- `Firestore` para persistir los datos finales.

## Nota para siguientes iteraciones

Antes de implementar esta feature en codigo, conviene definir:

1. El esquema definitivo de `payrollDocuments`.
2. El proveedor OCR inicial del MVP.
3. El flujo exacto de subida y estados.
4. La pantalla de revision manual.
