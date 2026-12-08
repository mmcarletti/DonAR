# DonAR

**Donantes de sangre habituales para Argentina.**

En 2026 Argentina dejó de exigir a las familias que consigan donantes para una cirugía
(Resolución 536/2026 del Ministerio de Salud). Es un cambio justo, pero hasta ahora más de la mitad
de la sangre del sistema público venía de esa "donación de reposición". Ahora el sistema depende
solo de donantes voluntarios y habituales, y con que el 5 % de la población done dos veces por año
alcanzaría para todo el país.

DonAR ayuda a que quien dona una vez vuelva a donar:

- **Qué falta y dónde:** la portada muestra qué grupos le faltan hoy a cada banco de sangre, un
  mapa con los bancos y las colectas, y las próximas fechas.
- **Cuándo podés volver:** cada donante ve la próxima fecha en la que puede donar, según el
  criterio del Ministerio de Salud.
- **Turnos:** el donante reserva y cancela su turno desde la app.
- **Panel del banco:** el personal actualiza el stock por grupo, ve los turnos del día y registra
  las donaciones.
- **Tu sangre ayudó:** cuando el banco usa una unidad, el donante se entera. Es lo que más motiva a
  volver.

> DonAR no reemplaza la evaluación médica. La aptitud para donar la decide siempre el banco de
> sangre.

**Estado:** en desarrollo. La primera provincia cargada es Córdoba, con el banco de sangre de
Capital y las colectas oficiales de diciembre de 2026. **El stock que se muestra es de
demostración** hasta que un banco lo cargue en DonAR. Los avisos por mail (cuando falta tu grupo y cuando ya
podés volver a donar) están activos en el entorno de prueba.

## Arquitectura

[![DonAR en AWS Amplify: las personas usan el navegador; las páginas pasan por el firewall, la CDN y el render de Next.js; los datos van a la Data API, que consulta PostgreSQL con RLS](docs/img/arquitectura.png)](docs/img/arquitectura.png)

Next.js sobre **AWS Amplify (Gen 3)**, en el plan gratuito: hosting con CDN y firewall gestionado,
PostgreSQL 17 con row level security en todas las tablas, login con mail verificado y una Data
API. Nada queda prendido 24/7.

El detalle (modelo de datos, quién ve qué, datos personales, despliegue, costos y la fase 2) está en
[`docs/arquitectura.md`](docs/arquitectura.md).

## Desarrollo local

Requiere Node.js 22.12+, Docker y AWS CLI v2 reciente (con `aws amplifygen3`).

```bash
npm ci
aws amplifygen3 local run                                   # backend en Docker + app en :3000
aws amplifygen3 local backend seed --file seeds/cordoba.sql # datos de Córdoba
scripts/test-rls.sh                                         # pruebas de permisos
```

Abrí http://localhost:3000. Los mails de prueba (verificación, reseteo) se ven en
http://localhost:8025.

Los diagramas se generan con `docs/diagramas.py` (ver el encabezado del archivo).

## Licencia

MIT
