# Capacidad: transactions

## MODIFIED Requirements

### Requirement: Origen de un movimiento
Un movimiento PUEDE venir de un banco. En ese caso el sistema DEBE guardar el concepto original, el banco y la
huella usada para detectar duplicados, sin permitir que se pierdan al editar. El usuario DEBE poder añadir
una descripción y una categoría sin alterar el concepto original.

#### Scenario: Editar un movimiento importado
- GIVEN un movimiento importado con concepto "COMPRA PAYPAL *GOOGLE"
- WHEN el usuario le añade la descripción "Almacenamiento" y la categoría "Ocio"
- THEN el movimiento muestra la descripción y la categoría
- AND conserva el concepto original

#### Scenario: Reimportar tras editar
- GIVEN un movimiento importado y editado
- WHEN se reimporta el mismo fichero
- THEN el movimiento sigue como estaba y no se duplica

### Requirement: Copia de seguridad con origen
La copia de seguridad DEBE incluir el origen de los movimientos importados. Importar una copia sin ese campo
(de una versión anterior) DEBE seguir funcionando.

#### Scenario: Copia antigua
- GIVEN una copia de la v0.1 sin información de origen
- WHEN el usuario la importa
- THEN se acepta y los movimientos se tratan como manuales
