# Propuesta: v0.2 — importar movimientos del banco

> Convención: en las specs, **DEBE** equivale a SHALL/MUST (requisito obligatorio).
> Código, identificadores y comentarios en inglés; documentación en español.

## Contexto

Hoy todo se apunta a mano. El objetivo de esta versión es que **los movimientos entren solos** desde el
extracto que el banco permite descargar, y que apuntar a mano pase a ser algo secundario (corregir,
añadir una descripción, un gasto en efectivo).

Se parte de un fichero real de Santander (cuenta online, agosto de 2026). Todo lo que se afirma del formato
sale de ese fichero; **ningún otro banco está verificado**.

## Alternativas estudiadas

| Vía | Veredicto |
|---|---|
| Importar el extracto descargado (Excel/CSV) | **Elegida.** Sin red, sin permisos nuevos, encaja con "tus datos no salen del móvil" |
| API bancaria PSD2 (agregador) | Descartada por ahora: exige permiso `INTERNET` y un servicio externo, y contradice la decisión de "sin servidores". GoCardless Bank Account Data tiene los registros cerrados |
| Leer notificaciones de la app del banco | Posible más adelante (local y sin internet), pero frágil: depende del texto de la notificación |

## Formato del extracto de Santander (verificado con un fichero real)

- Fichero `.xlsx`, una hoja. Cabecera con cuenta, titular, saldo y fecha de descarga.
- Tabla desde la fila 8: **Fecha operación, Fecha valor, Concepto, Importe, Saldo, Divisa**.
- Todas las celdas son **texto**: fechas `dd/mm/aaaa`, importes `-1.000,00€` (punto de millar, coma decimal).
- Orden: del más reciente al más antiguo.
- `Saldo` es el saldo **tras** cada movimiento: permite comprobar la cadena y calcular el saldo inicial. Comprobado en el fichero real: 40 filas, 0 roturas al recorrerlas de la más antigua a la más reciente.
- No hay identificador de movimiento ni categoría.
- El filtro de la banca permite rangos limitados (el usuario descargó agosto); por eso hay que poder cargar
  varios ficheros sin duplicar.

## Cambios propuestos

| Capacidad | Resumen |
|---|---|
| `import` (nueva) | Leer el extracto, validarlo, detectar duplicados, proponer clasificación y confirmar |
| `import-entry` (nueva) | Pantalla Importar con los pasos por banco, y recibir el fichero desde el menú de compartir de Android |
| `transactions` (modificada) | Un movimiento puede venir de un banco; el original no se pierde y se puede añadir descripción y categoría |
| `month-closing` (**eliminada**) | Se quita el cierre de mes: no hay meses cerrados ni bloqueados |
| `monthly-summary` (nueva) | Gasto, entradas y ahorro de cada mes calculados de los movimientos y los saldos importados |
| `home-and-history` (modificada) | Importar es la acción principal; añadir a mano pasa a secundario (se hace **después** de tener datos reales) |

## Decisiones ya tomadas (en la conversación)

- Primero **solo Santander**. Los demás bancos salen como "próximamente" hasta tener un fichero de ejemplo.
- Un **lector por banco**, independientes entre sí.
- Pantalla Importar: pasos escritos dentro de la app (offline) y un botón al artículo oficial de ayuda del banco.
- Orden: especificación → importador mínimo → cargar 2026 y verificar en móvil → compartir desde el banco →
  reorganizar la app con datos reales → reglas automáticas de categorías.

## Decisiones pendientes (propuesta por defecto)

1. **Clasificación de nómina y traspasos a ahorro**: la app *propone* (p. ej. ingreso grande de la empresa =
   nómina; transferencia a tu propio nombre = traspaso a Ahorro) y el usuario **confirma en el resumen**. Las
   reglas confirmadas se recuerdan para el siguiente fichero.
2. **Saldo inicial**: si la app no tiene movimientos, se ofrece fijar el saldo inicial de "Gastos" con el saldo
   anterior al primer movimiento; si ya tiene datos, solo se avisa de la diferencia.
3. **Cierre de mes: se quita** (decisión del usuario del 6/12/2026). El mes se resume solo de las fechas y los traspasos a Ahorro; ver `monthly-summary`.
4. **Mes que financia (`fundsMonth`): se elimina** (decisión del usuario del 6/12/2026). El mes de un ingreso es el de su fecha, como en el banco, y desaparece la pregunta "¿para qué mes es?". Lo que queda de la nómina se ve con el **saldo actual** de Gastos, que coincide con el del banco.
5. **Bizum entre amigos**: se importan como gasto o ingreso normal; sin tratamiento especial.

## Fuera de alcance

Otros bancos, PDF, API PSD2, lectura de notificaciones, reglas de categorías aprendidas automáticamente,
reorganización visual de la app (viene después, con datos reales).

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El banco cambia el formato del Excel | Validar la cabecera; si no cuadra, rechazar con mensaje claro sin tocar datos |
| Leer `.xlsx` en el móvil | Es un zip con XML; se verificará con Context7 si se usa librería o lector propio |
| Duplicados al solapar ficheros | Huella = fecha + concepto + importe + saldo posterior; comprobación de cadena de saldos |
| Datos personales en el fichero | Los tests usan un fichero inventado; nada real entra en el repo (es público) |
| Compartir hacia la app no probado | Se marca "sin verificar" hasta probarlo en móvil real |
