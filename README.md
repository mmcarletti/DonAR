# DonAR

**Donantes de sangre habituales para Argentina.**

En 2026 Argentina dejó de exigir a las familias que consigan donantes para una cirugía
(Resolución 536/2026 del Ministerio de Salud). Es un cambio justo, pero hasta ahora más de la mitad
de la sangre del sistema público venía de esa "donación de reposición". Ahora el sistema depende
solo de donantes voluntarios y habituales, y con que el 5 % de la población done dos veces por año
alcanzaría para todo el país.

DonAR ayuda a que quien dona una vez vuelva a donar:

- **Qué falta y dónde:** cada banco de sangre muestra qué grupos necesita hoy.
- **Aviso cuando te necesitan:** si falta tu grupo cerca tuyo, te llega un mail con un botón para
  reservar turno.
- **Cuándo podés volver:** la app recuerda la próxima fecha en la que podés donar.
- **Tu sangre ayudó:** el banco puede avisarte cuando tu donación se usó.

> DonAR no reemplaza la evaluación médica. La aptitud para donar la decide siempre el banco de
> sangre.

**Estado:** en desarrollo.

## Stack

Next.js sobre AWS Amplify (Gen 3): hosting, Postgres con row level security y login, en el plan
gratuito.

## Desarrollo local

Requiere Node.js 22.12+, Docker y AWS CLI v2 reciente (con `aws amplifygen3`).

```bash
npm ci
aws amplifygen3 local run
```

Abrí http://localhost:3000.

## Licencia

MIT
