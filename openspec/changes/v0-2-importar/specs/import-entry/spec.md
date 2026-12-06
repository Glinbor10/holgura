# Capacidad: import-entry

## ADDED Requirements

### Requirement: Pantalla Importar
El sistema DEBE ofrecer una pantalla Importar accesible desde Inicio de forma destacada, con un botón para elegir
uno o varios ficheros y la lista de bancos.

#### Scenario: Elegir ficheros
- GIVEN la pantalla Importar
- WHEN el usuario pulsa el botón de elegir ficheros y selecciona dos `.xlsx`
- THEN se muestra el resumen de importación del lote

### Requirement: Pasos por banco
Cada banco soportado DEBE mostrar los pasos para descargar el extracto, escritos dentro de la app (sin
conexión), y un botón que abra su página oficial de ayuda en el navegador. Un banco sin lector verificado
DEBE aparecer como "próximamente", sin pasos ni botón de ayuda.

#### Scenario: Santander
- GIVEN la pantalla Importar
- WHEN el usuario abre Santander
- THEN ve los pasos (cuenta → filtrar fechas → descargar Excel → compartir) y un botón a la ayuda oficial

#### Scenario: Banco sin lector
- GIVEN un banco marcado como próximamente
- WHEN el usuario lo ve en la lista
- THEN no puede importar con él ni se le muestran instrucciones

### Requirement: Recibir el fichero desde el menú de compartir
El sistema DEBE aparecer como destino al compartir un `.xlsx` desde otra app de Android y abrir el resumen
de importación con ese fichero.

#### Scenario: Compartir desde la app del banco
- GIVEN el extracto descargado en la app del banco
- WHEN el usuario lo comparte y elige Holgura
- THEN Holgura se abre con el resumen de importación

### Requirement: Sin conexión
La importación DEBE funcionar sin red y sin el permiso `INTERNET`. Abrir la ayuda del banco usa el navegador
del sistema y no hace que la app se conecte.

#### Scenario: Modo avión
- GIVEN el móvil en modo avión
- WHEN el usuario importa un fichero
- THEN la importación termina sin errores
