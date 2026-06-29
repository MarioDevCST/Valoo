# Roadmap inicial

## Ya integrado

1. Base del proyecto con React y Vite en JavaScript.
2. Navegacion principal entre `dashboard`, `nominas` y `perfil`.
3. Layout principal con `Header` fijo y `Sidebar` plegable.
4. Branding inicial con `ValooLogo.png` en cabecera y `Valoofavicon.png` como favicon.
5. UI inicial orientada a control de nominas, tareas, insights y perfil laboral.
6. Integracion base con Firebase.
7. Firestore conectado con lectura preparada para colecciones y documento principal de perfil.
8. Fallback a datos locales de ejemplo cuando Firestore no tiene datos o falla la lectura.
9. Estado visual de sincronizacion para indicar si la app esta en modo Firebase o demo.
10. Autenticacion base con Firebase Authentication mediante email y contrasena.
11. Pantalla de login y registro cuando no existe sesion iniciada.
12. Cierre de sesion integrado en la cabecera.
13. Build y lint pasando correctamente con la estructura actual.
14. Lector de nominas preparado para extraccion inteligente con IA configurable por variables de entorno.
15. Persistencia redisenada hacia subcolecciones por usuario en `users/{uid}/payrolls`, `users/{uid}/payrollImports` y `users/{uid}/payrollTemplates`.
16. Respuesta cruda de OCR e IA visible en la interfaz para depuracion y mejora del pipeline.
17. Gemini configurado en entorno local para pruebas del lector con extraccion inteligente real.
18. Prompt de IA ampliado para devolver `consistencyChecks` con comprobaciones trazables, importes declarados/calculados y conceptos usados.
19. Nueva vista de detalle por nomina accesible desde el listado y desde el historial del lector mediante la ruta `/nominas/:payrollId`.
20. Detalle de nomina conectado a `users/{uid}/payrolls/{payrollId}` y a su `payrollImport` asociado para recuperar OCR, respuesta cruda y metadatos de IA.
21. Trazabilidad visual de comprobaciones en lector y detalle, con conceptos usados y evidencia OCR disponible bajo demanda mediante boton `Ver detalle`.
22. Campo de incidencias generales retirado de la UI principal por baja fiabilidad en esta fase; se prioriza la revision manual del usuario.
23. Guardado reforzado para que prevalezcan los valores validados/editados por el usuario en `validatedData` frente a la propuesta original de la IA.
24. Tarjetas de nomina actualizadas para reflejar mejor el estado del documento validado y enlazar al detalle completo.
25. Mejora de responsive en `Header`, `Sidebar`, lector, detalle y paneles principales con foco en experiencia movil.
26. Boton de apertura del documento ajustado para navegar correctamente al recurso de Cloudinary desde la vista de detalle.
27. Iteraciones recientes validadas con `lint` y `build` en cada cambio relevante del flujo de lector, detalle y UI.

## Siguientes pasos probables

1. Conectar una clave real de IA para dejar de depender del fallback local.
2. Mover el procesamiento IA a backend o Cloud Functions para no exponer credenciales en cliente.
3. Ajustar reglas de Firestore al nuevo modelo por usuario.
4. Refinar la fiabilidad del analisis y decidir cuando reintroducir incidencias automáticas en la UI.
5. Marcar visualmente los campos editados manualmente respecto a la propuesta inicial de la IA.
6. Evolucionar el dashboard con comparativas reales y alertas automatizadas.
7. Seguir factorizando componentes y separar paginas, bloques y servicios.
