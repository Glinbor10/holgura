# Tareas: v0.2 importar movimientos

Orden TDD: primero el test que falla, luego el mínimo código. `[x]` = hecha **y verificada**.
Los tests usan un fichero **inventado** con el formato real; nunca datos del usuario.

## 1. Especificación
- [ ] 1.1 Revisar y cerrar las decisiones pendientes de `proposal.md`

## 2. Dominio puro (`src/domain`)
- [x] 2.1 `santanderStatement`: texto de importe y fecha a céntimos e ISO
- [x] 2.2 Cadena de saldos y saldo anterior al primer movimiento
- [x] 2.3 Huella de duplicados y fusión de lotes
- [x] 2.5 Emparejar movimientos manuales con los del banco (mismo importe, fecha igual o cercana)
- [x] 2.4 Propuesta de clasificación (gasto, ingreso, traspaso a/desde Ahorro). Una nómina es un ingreso: el ahorro ya llega como traspaso aparte del banco

## 3. Datos (`src/data`)
- [x] 3.1 Lector del `.xlsx` propio (zip con `DecompressionStream` + XML), sin librería nueva; probado con un fichero real de Santander
- [x] 3.2 Campo de origen en `Transaction` y validación en la copia de seguridad (campo opcional, sin subir `schemaVersion`)
- [x] 3.4 Campo "fuera de la cuenta" (efectivo) y su exclusión del saldo, en `Transaction` y en la copia de seguridad
- [x] 3.3 Guardado atómico del lote

## 4. Pantallas
- [x] 4.1 Importar: elegir ficheros, resumen, confirmar (verificado en navegador con extractos inventados; falta el móvil)
- [x] 4.2 Pasos por banco y botón a la ayuda oficial (Santander; resto "próximamente")
- [x] 4.3 Editar descripción y categoría de un movimiento importado (verificado en navegador)

## 4b. Quitar el cierre de mes y `fundsMonth`
- [x] 4b.1 Resumen mensual calculado de movimientos y traspasos (`monthly-summary`), con tests
- [x] 4b.2 Quitar `closing.ts`, la pantalla de cierre, el arrastre y el bloqueo de meses cerrados
- [x] 4b.3 Quitar la pantalla de nómina, sus ajustes, `fundsMonth` y su uso en `balances`, `mutations` y las rutas
- [x] 4b.4 Importar copias antiguas con cierres: se ignoran sin error

## 5. Verificación en Android
Hecho en el emulador `holgura_api35` (Android 35, WebView real, SQLite real) con extractos inventados el 6/12/2026.
Falta repetirlo en un móvil real.

- [x] 5.0 Abrir el enlace de ayuda de Santander desde la app sin permiso `INTERNET` (emulador: abre Chrome; el APK de debug no declara `INTERNET`)
- [x] 5.0b Selector de archivos nativo, lectura del `.xlsx` con `DecompressionStream`, resumen, importar, solapado entre ficheros (3 repetidos) y fichero estropeado (emulador)
- [x] 5.0c Los datos importados sobreviven a cerrar la app a la fuerza (SQLite, emulador)
- [ ] 5.1 Importar los 12 meses de 2026 y comprobar que los saldos cuadran con el banco
- [ ] 5.2 Importar en modo avión y sin permiso `INTERNET`

## 6. Compartir desde el banco
- [x] 6.1 Recibir `.xlsx` compartido y abrir el resumen (plugin `SharedFiles`, `SEND` y `SEND_MULTIPLE`)
- [x] 6.1b Verificado en el emulador desde el gestor de archivos: con la app abierta, con la app cerrada (arranque en frío), con dos ficheros a la vez, y sin reprocesar al volver a entrar
- [ ] 6.2 Verificar en el móvil con la app real de Santander (qué tipo MIME envía; se aceptan `.xlsx` y `application/octet-stream`)

## 7. Reorganizar la app con datos reales
- [ ] 7.1 Inicio centrado en lo importado y lo que falta por clasificar
- [ ] 7.2 Añadir a mano como acción secundaria
