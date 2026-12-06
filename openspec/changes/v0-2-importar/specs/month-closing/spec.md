# Capacidad: month-closing

## REMOVED Requirements

### Requirement: Cierre asistido con sobrante
**Motivo:** con los movimientos importados, lo que se ahorra y se gasta cada mes se calcula directamente de
las fechas y los saldos; ya no hace falta un cierre manual.

### Requirement: Cierre asistido con saldo negativo
**Motivo:** igual que el anterior.

### Requirement: Cierre solo de meses terminados
**Motivo:** sin cierre no hay meses cerrados.

### Requirement: Reabrir el último mes cerrado
**Motivo:** sin cierre no hay nada que reabrir. Tampoco hay meses bloqueados: cualquier movimiento se puede editar.

## MODIFIED Requirements

### Requirement: Presupuesto disponible del mes
El "disponible" de un mes DEJA de depender de un arrastre decidido por el usuario. Se calcula de los movimientos
(ver `monthly-summary`).
