<div align="center">

<img src="app/assets/icon-only.svg" width="96" alt="Logotipo de Holgura: un escudo azul y dorado atravesado por un símbolo de dólar">

# Holgura

**Control de nómina, gastos y ahorro para Android, sin conexión.**

Holgura calcula cuánto dinero se puede gastar realmente cada mes.<br>
Funciona sin conexión, sin cuentas y sin servidores. La aplicación no dispone de permiso de internet.

[![Última versión](https://img.shields.io/github/v/release/Glinbor10/holgura?include_prereleases&label=versi%C3%B3n)](https://github.com/Glinbor10/holgura/releases/latest)
![Android](https://img.shields.io/badge/Android-3DDC84?logo=android&logoColor=white)
![Sin internet](https://img.shields.io/badge/internet-sin%20permiso-brightgreen)
![Datos](https://img.shields.io/badge/datos-solo%20en%20el%20dispositivo-brightgreen)
[![Licencia](https://img.shields.io/badge/licencia-PolyForm%20Noncommercial-blue)](LICENSE.md)

[**Descargar la aplicación (APK)**](https://github.com/Glinbor10/holgura/releases/latest)

<br>

<p align="center">
  <img src="docs/screenshots/menu-oscuro.png" width="240" alt="Menú para añadir un gasto (borde rojo) o un ingreso (borde verde)">
  <img src="docs/screenshots/inicio-oscuro.png" width="240" alt="Inicio con el dinero disponible, el botón para importar del banco y el ahorro">
  <img src="docs/screenshots/import-4-importar-fusion.png" width="240" alt="Resumen de una importación: movimientos nuevos, fusionados con lo apuntado a mano y ya importados">
</p>

</div>

## Descripción

Holgura responde a una pregunta concreta: cuánto dinero queda disponible este mes una vez descontados los gastos y atendidos el ahorro y los gastos fijos. Para ello importa el extracto de Santander (o se apuntan a mano los gastos en efectivo y los imprevistos) y presenta el importe disponible junto con el ritmo de gasto diario que permite llegar a fin de mes.

Todos los datos se almacenan exclusivamente en el dispositivo.

## Características

| Función | Descripción |
|---|---|
| Dinero disponible | Importe disponible del mes y gasto diario recomendado, con una gráfica interactiva de su evolución. |
| Importar del banco | Carga el Excel que se descarga de la app del banco, sin apuntar nada a mano, también compartiéndolo directamente a Holgura. Detecta lo ya importado, no duplica y avisa si el saldo no cuadra. Por ahora solo Santander. |
| Gastos e ingresos a mano | Para el efectivo y lo que no pasa por el banco, con teclado numérico propio y categorías con icono. Un gasto a mano se une al del banco si coincide. |
| Gastos fijos | Generación automática de pagos recurrentes (alquiler, suscripciones, etc.) el día indicado, con posibilidad de pausarlos. |
| Ahorro | Traspasos a ahorro detectados al importar, histórico mensual y total acumulado. |
| Copia de seguridad | Exportación e importación de los datos en un fichero que el usuario conserva donde prefiera. |
| Apariencia | Modo claro y modo oscuro, según la configuración del dispositivo. |

### Registro de un gasto

<p align="center">
  <img src="docs/screenshots/demo.gif" width="300" alt="Animación: se pulsa el botón de añadir, se elige Gasto, se introduce 42,50 euros, se selecciona la categoría Ocio y se guarda; el dinero disponible disminuye">
</p>

<details>
<summary>Más capturas</summary>
<br>
<p align="center">
  <img src="docs/screenshots/import-2-importar-pasos.png" width="220" alt="Importar del banco: pasos para descargar el extracto de Santander">
  <img src="docs/screenshots/movimientos-oscuro.png" width="220" alt="Movimientos del mes agrupados por día">
  <img src="docs/screenshots/ahorro-oscuro.png" width="220" alt="Histórico de ahorro mensual">
</p>
<p align="center">
  <img src="docs/screenshots/gasto-oscuro.png" width="220" alt="Nuevo gasto con teclado numérico y categorías">
  <img src="docs/screenshots/fijos-oscuro.png" width="220" alt="Gastos fijos con interruptor para pausarlos">
  <img src="docs/screenshots/ajustes-oscuro.png" width="220" alt="Configuración: importar, gastos fijos, ahorro de partida y categorías">
</p>
</details>

## Funcionamiento

El cálculo parte del saldo real de la cuenta, sin cierres ni pasos manuales entre un mes y otro.

- **Dinero disponible.** Es el saldo de la cuenta de gastos, que coincide con el del banco una vez importado el extracto.
- **Ahorro.** El importe ahorrado es el ahorro de partida (lo que ya se tenía al empezar, indicado una sola vez) más los traspasos a ahorro, menos lo que se saca de él. Al importar, las transferencias a la propia cuenta se detectan como ahorro y se pueden corregir una a una.
- **Efectivo.** Un gasto marcado como "fuera de la cuenta" no cuenta en nada: ni en el saldo ni en el gasto del mes ni en las categorías. Lo que cuenta es la retirada del cajero, que el banco trae como un gasto.
- **Importaciones seguras.** Importar nunca borra lo apuntado a mano: lo une al movimiento del banco si coincide y, si no, lo deja como está. Si falta un extracto y el saldo no encaja, la app lo avisa antes de guardar.

## Privacidad y seguridad

La aplicación está diseñada para que la información financiera permanezca bajo control exclusivo del usuario. Las siguientes afirmaciones son verificables:

- **Sin permiso de internet.** Sin dicho permiso, Android no permite a la aplicación conectarse a ninguna red. Puede comprobarse en los ajustes del dispositivo, en *Aplicaciones > Holgura > Permisos*.
- **Verificación en cada versión.** Al compilar el APK se leen sus permisos y se publican en las notas de la versión. Si apareciera algún permiso de red, la versión no se publica.
- **Sin copia automática de Android.** La copia en la nube de Android está desactivada para esta aplicación, de modo que ningún dato se transfiere a la cuenta de Google.
- **Sin cuentas, servidores ni analíticas.** El código fuente es público.
- **Almacenamiento privado.** Los datos residen en la memoria privada de la aplicación, a la que no pueden acceder otras aplicaciones.

Las copias de seguridad son responsabilidad del usuario, que las exporta cuando lo considera oportuno. Si se desinstala la aplicación o se cambia de dispositivo, dicha copia es el único medio de recuperar los datos.

## Instalación en Android

1. Desde el dispositivo, abrir la [última versión](https://github.com/Glinbor10/holgura/releases/latest) y descargar el fichero `.apk` de la sección *Assets*.
2. Abrir el fichero e instalarlo. Android solicitará autorización para instalar aplicaciones de orígenes desconocidos.

> [!IMPORTANT]
> Antes de actualizar, se recomienda exportar una copia de seguridad desde Configuración y guardarla fuera de la aplicación. Android no conserva ninguna copia automática de Holgura.

> [!NOTE]
> **Aviso de Google Play Protect.** Android puede mostrar el mensaje «Aplicación bloqueada para proteger tu dispositivo» o «Play Protect no conoce ninguna otra aplicación de este desarrollador». Es habitual en las aplicaciones que no se distribuyen a través de Google Play. Para continuar, debe pulsarse la opción **Instalar de todas formas** (la opción «Entendido» cancela la instalación).

### Verificación de la firma

La huella SHA-256 del certificado con el que se firman todas las versiones es:

```
93aa3a7aa18eccbde21e21d02ebc6f7a86f1184c52ac9986fafc859da6b7f6d0
```

Puede comprobarse con `apksigner verify --print-certs holgura-vX.Y.Z.apk`. La huella figura también en las notas de cada versión.

## Estado del proyecto

Versión 0.1, en fase de pruebas. Pueden existir errores. Los fallos detectados pueden comunicarse mediante las [incidencias](https://github.com/Glinbor10/holgura/issues/new/choose), sin adjuntar datos personales ni copias de seguridad reales.

## Hoja de ruta

- [ ] Importación de movimientos desde el fichero CSV del banco
- [ ] Objetivos de ahorro con nombre y meta
- [ ] Versión web instalable para iPhone
- [ ] Presupuestos por categoría con avisos

## Licencia

Holgura se distribuye bajo la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md). Se permite usar, estudiar y modificar el software con fines no comerciales: uso personal, afición, educación y organizaciones sin ánimo de lucro. El uso comercial requiere autorización previa del titular.

Se trata de una licencia de código disponible. No es una licencia de código abierto en el sentido estricto de la Open Source Initiative, que no admite restricciones al uso comercial.

Required Notice: Copyright (c) 2026 Guillermo Linares Borrego

<sub>Código y guía de desarrollo: [`docs/DESARROLLO.md`](docs/DESARROLLO.md) · Seguridad: [`SECURITY.md`](SECURITY.md)</sub>
