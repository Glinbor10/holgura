# Capacidad: import

## ADDED Requirements

### Requirement: Leer el extracto de Santander
El sistema DEBE leer un `.xlsx` de Santander y convertir cada fila a un movimiento candidato: fecha de la
**fecha de operación**, importe en **céntimos enteros** con signo, concepto original y saldo posterior.
Las filas anteriores a la cabecera `Fecha operación | Fecha valor | Concepto | Importe | Saldo | Divisa` se
ignoran.

#### Scenario: Importe con punto de millar
- GIVEN una fila con importe `-1.000,00€`
- WHEN se lee el fichero
- THEN el candidato tiene importe -100000 céntimos

#### Scenario: Fichero que no es de Santander
- GIVEN un `.xlsx` sin la cabecera esperada
- WHEN el usuario lo elige
- THEN el sistema lo rechaza con un mensaje claro
- AND no modifica ningún dato

### Requirement: Comprobar la cadena de saldos
El sistema DEBE comprobar que, ordenados de más antiguo a más reciente, cada saldo es el anterior más el
importe del movimiento. Si no cuadra, DEBE avisar y no importar sin confirmación expresa.

#### Scenario: Fichero consistente
- GIVEN un extracto cuya cadena de saldos cuadra
- WHEN se valida
- THEN se calcula el saldo anterior al primer movimiento (saldo del más antiguo menos su importe)

#### Scenario: Faltan filas
- GIVEN un extracto al que le falta un movimiento intermedio
- WHEN se valida
- THEN se avisa de que la cadena de saldos no cuadra

### Requirement: Detectar duplicados
El sistema DEBE identificar cada movimiento importado por fecha, concepto, importe y saldo posterior, y NO
DEBE crear un movimiento que ya exista. Dos movimientos con la misma fecha, concepto e importe pero distinto
saldo posterior son movimientos distintos.

#### Scenario: Reimportar el mismo fichero
- GIVEN un fichero ya importado
- WHEN el usuario lo importa otra vez
- THEN no se crea ningún movimiento y se informa de que todo estaba ya importado

#### Scenario: Ficheros que se solapan
- GIVEN un fichero de 1 a 31 de agosto ya importado y otro del 15 de agosto al 15 de septiembre
- WHEN se importa el segundo
- THEN solo se crean los movimientos posteriores al 31 de agosto

#### Scenario: Dos cargos iguales el mismo día
- GIVEN dos compras idénticas el mismo día con distinto saldo posterior
- WHEN se importa el fichero
- THEN se crean los dos movimientos

### Requirement: Varios ficheros a la vez
El sistema DEBE permitir elegir varios ficheros y tratarlos como un único lote, ordenado por fecha.

#### Scenario: Doce meses de golpe
- GIVEN doce ficheros mensuales
- WHEN el usuario los elige a la vez
- THEN se muestra un único resumen con el total del lote

### Requirement: Resumen y confirmación
Antes de guardar, el sistema DEBE mostrar un resumen (movimientos nuevos, duplicados ignorados, rango de
fechas, saldo inicial detectado, avisos) y solo guardar cuando el usuario confirme. Guardar DEBE ser atómico:
si algo falla, los datos no cambian.

#### Scenario: Cancelar
- GIVEN un resumen mostrado
- WHEN el usuario cancela
- THEN no se guarda nada

### Requirement: Clasificar al importar
El sistema DEBE convertir cada candidato en un tipo de movimiento: importes negativos en `EXPENSE`; positivos
en `INCOME`; y **proponer** como nómina o como traspaso a Ahorro los que lo parezcan. El usuario DEBE poder
corregir la propuesta en el resumen. Una nómina importada pregunta el mes que financia con el mismo criterio
que la pantalla de nómina.

#### Scenario: Traspaso a la cuenta de ahorro
- GIVEN una transferencia saliente a nombre del propio titular
- WHEN se muestra el resumen
- THEN se propone como traspaso de Gastos a Ahorro y no como gasto

#### Scenario: Nómina
- GIVEN un ingreso recurrente grande de la empresa
- WHEN se muestra el resumen
- THEN se propone como nómina con su mes que financia

### Requirement: Saldo inicial
Si la app no tiene movimientos, el sistema DEBE ofrecer fijar el saldo inicial de Gastos con el saldo anterior
al primer movimiento importado. Si ya hay movimientos, DEBE mostrar la diferencia entre el saldo calculado y el
del último movimiento importado, sin cambiar nada.

#### Scenario: Primera importación
- GIVEN una app sin movimientos
- WHEN se confirma el lote
- THEN el saldo de Gastos tras el último movimiento coincide con el `Saldo` del extracto

### Requirement: Movimientos manuales anteriores
Importar NUNCA DEBE borrar movimientos manuales por su cuenta. Al importar, el sistema DEBE buscar entre los
movimientos manuales del rango los que coincidan con uno del banco (mismo importe y fecha igual o muy cercana)
y proponer **fusionarlos**: queda un solo movimiento, con los datos del banco y la descripción y categoría que
puso el usuario. Los manuales sin pareja DEBEN quedarse como están y mostrarse en el resumen para que el
usuario elija conservarlos o borrarlos.

#### Scenario: Gasto apuntado a mano que luego sale en el banco
- GIVEN un gasto manual de 12,50 € el 3 de diciembre con la categoría "Comida"
- WHEN se importa diciembre y el banco trae un cargo de 12,50 € el 3 o 4 de diciembre
- THEN se propone fusionarlos
- AND al confirmar queda un solo gasto, con la categoría "Comida" y el concepto del banco

#### Scenario: Manual sin pareja
- GIVEN un gasto manual de 5,00 € que no aparece en el banco
- WHEN se importa el mes
- THEN el gasto manual sigue existiendo tras la importación
- AND el resumen lo muestra como "sin pareja en el banco"

### Requirement: Efectivo y movimientos fuera de la cuenta
Un movimiento DEBE poder marcarse como **fuera de la cuenta** (por ejemplo, pagado en efectivo). Esos
movimientos NO cuentan para el saldo de Gastos, no se fusionan con el banco y no se ofrecen para borrar al
importar, pero sí aparecen en el resumen del mes.

#### Scenario: Gasto en efectivo
- GIVEN un gasto de 8,00 € marcado como efectivo en diciembre
- WHEN se importa diciembre
- THEN el gasto sigue ahí
- AND el saldo de Gastos sigue coincidiendo con el del banco
- AND el gasto de diciembre no incluye esos 8,00 €
