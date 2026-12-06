# Capacidad: monthly-summary

## ADDED Requirements

### Requirement: Resumen de cada mes
El sistema DEBE mostrar, para cada mes, cuánto se ha **gastado**, cuánto ha **entrado** y cuánto se ha
**ahorrado**, calculado solo de los movimientos del mes (por su fecha) y de los traspasos a Ahorro. NO requiere
cerrar el mes y se actualiza al importar o editar.

#### Scenario: Mes con nómina y ahorro
- GIVEN en agosto un ingreso de 1.512,87 €, gastos por 400,00 € y un traspaso de 1.000,00 € a Ahorro
- WHEN el usuario abre el resumen de agosto
- THEN ve entradas 1.512,87 €, gastos 400,00 € y ahorrado 1.000,00 €

#### Scenario: Importar un mes pasado
- GIVEN la app con septiembre importado
- WHEN se importa agosto
- THEN el resumen de agosto aparece sin ninguna acción más del usuario

### Requirement: Histórico mensual
El sistema DEBE listar los meses con movimientos y el ahorro acumulado, sin pasos manuales entre un mes y otro.

#### Scenario: Doce meses importados
- GIVEN movimientos de enero a diciembre importados
- WHEN el usuario abre el histórico
- THEN ve los doce meses con su gasto y su ahorro
