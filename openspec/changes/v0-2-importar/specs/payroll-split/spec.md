# Capacidad: payroll-split

## REMOVED Requirements

### Requirement: Pantalla "Ha llegado la nómina"
**Motivo:** la nómina entra sola al importar el extracto, como un ingreso más. Ya no hay que apuntarla ni repartirla a mano.

### Requirement: Importe habitual, reparto fijo y "financia el mes siguiente"
**Motivo:** sin pantalla de nómina no hay nada que prellenar. Sin cierre de mes, el mes que financia cada ingreso tampoco importa: el disponible es el saldo real.

## MODIFIED Requirements

### Requirement: Apartar para ahorro
Apartar dinero para ahorro pasa a ser un traspaso de Gastos a Ahorro. Al importar se detecta si el banco lo trae como transferencia a la propia cuenta, y el usuario puede cambiar el tipo de cada movimiento antes de guardar.
