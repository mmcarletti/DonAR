# Arquitectura de DonAR

DonAR es una app web en Next.js desplegada en **AWS Amplify (Gen 3)**: un solo servicio que da el
hosting, una base PostgreSQL, el login y una API de datos. No hay servidores propios ni nada
prendido 24/7: el backend se apaga solo cuando no se usa.

Los diagramas se generan con [`docs/diagramas.py`](diagramas.py) (librería
[`diagrams`](https://diagrams.mingrammer.com/) con los íconos oficiales de AWS). Solo dibujan los
componentes que la documentación de Amplify Gen 3 nombra; los servicios internos que Amplify no
documenta no aparecen como cajas propias.

## 1. Cómo funciona

[![DonAR en AWS Amplify: las personas usan el navegador; las páginas pasan por el firewall, la CDN y el render de Next.js; los datos van a la Data API, que consulta PostgreSQL con RLS](img/arquitectura.png)](img/arquitectura.png)

- **Hosting.** Cada pedido de página pasa por el **firewall gestionado** (reglas administradas de
  AWS WAF), la **CDN global** (CloudFront, según las cabeceras de las respuestas) con certificado de AWS Certificate Manager y el **render de Next.js
  en el servidor**. Los logs van a **CloudWatch Logs**.
- **Backend del entorno.** Cada entorno (`preview`, `production`) tiene su propia rama de backend,
  con su base, sus usuarios y su URL:
  - **PostgreSQL 17**, con row level security (RLS) en todas las tablas.
  - **Auth** con Better Auth gestionado por Amplify: mail y contraseña, mail verificado
    obligatorio, reseteo de contraseña. Los mails salen de un remitente compartido de Amplify,
    con el nombre "DonAR" y en castellano.
  - **Data API** compatible con PostgREST, generada a partir del esquema.
- **Dos caminos hacia los datos:**
  - **La portada** la arma el servidor: lee el stock y las colectas como `anon` (sin login) y
    llega con datos frescos en cada visita.
  - **Mi cuenta, los turnos y el panel del banco** corren en el navegador: el SDK de Amplify manda
    la clave publicable y el token del usuario, y la Data API consulta como `authenticated`.
- **El mapa** usa los mosaicos públicos de OpenStreetMap, fuera de AWS.

### Qué es público y qué no

La URL del backend y la **clave publicable son públicas por diseño**: cualquiera que abra el sitio
las ve. Lo que protege los datos son los `grant` y las políticas de RLS de cada tabla, que la base
aplica en cada pedido. Nada que salte RLS llega al navegador.

## 2. Modelo de datos

```mermaid
erDiagram
  blood_banks ||--o{ blood_stock : "tiene un nivel por grupo"
  blood_banks ||--o{ bank_staff : "tiene personal"
  blood_banks ||--o{ appointments : "recibe turnos"
  blood_banks ||--o{ donations : "registra"
  donors ||--o{ appointments : "reserva"
  donors ||--o{ donations : "dona"

  blood_banks {
    bigint id
    text name
    text province
    text city
    text address
    float lat
    float lng
    text appointment_channel
    bool is_demo
  }
  blood_stock {
    bigint bank_id
    blood_group blood_group
    stock_level level "normal, bajo, critico"
    timestamptz updated_at
  }
  bank_staff {
    text user_id
    bigint bank_id
  }
  donors {
    text user_id "el id del login"
    text display_name
    blood_group blood_group "nullable"
    text sex "F, M o null"
    text province
    text city
    bool notify_by_email
    timestamptz consent_at
  }
  appointments {
    bigint id
    text donor_id
    bigint bank_id
    timestamptz slot_at
    appointment_status status "reservado, cancelado, asistio, no_asistio"
  }
  donations {
    bigint id
    text donor_id
    bigint bank_id "null si la cargó el donante"
    date donated_on
    bool self_reported
    timestamptz used_at "tu sangre ayudó"
  }
  blood_drives {
    bigint id
    text place_name
    text city
    timestamptz starts_at
    text source_url
  }
```

- **`blood_drives`** son las colectas con fecha y lugar que publica cada ministerio provincial.
- **`my_next_donation()`** es una función de la base que calcula cuándo puede volver a donar cada
  donante (2 meses entre donaciones y un máximo de 4 por año para varones y 3 para mujeres, según
  el Ministerio de Salud). Corre con los permisos de quien la llama, así que solo ve lo propio.
- **Un donante tiene a lo sumo un turno `reservado`** a la vez (índice único parcial).
- El esquema vive en [`migrations/`](../migrations); los datos de cada provincia, en
  [`seeds/`](../seeds), con la fuente citada.

## 3. Quién ve qué (RLS)

Los permisos salen de las tablas, nunca de un claim del token. Ser "personal del banco X" es tener
una fila en `bank_staff`.

- **Cualquiera, sin login:** lee los bancos, el stock y las colectas. No puede escribir nada ni ver
  donantes.
- **Donante:**
  - lee y edita solo su perfil, y lo puede borrar;
  - reserva y cancela sus propios turnos, pero no puede marcarse "asistió";
  - carga donaciones anteriores a la app (`self_reported`), pero no puede registrar una como si
    fuera del banco ni marcar "tu sangre ayudó".
- **Personal de un banco:**
  - cambia el stock **solo de su banco**;
  - ve los turnos de su banco y, de quien reservó ahí, solo el nombre y el grupo;
  - registra donaciones en su banco y marca cuándo se usó una unidad.

[`scripts/test-rls.sh`](../scripts/test-rls.sh) prueba todo esto con usuarios reales contra la
Data API (25 casos), porque la consola SQL corre como administrador y salta RLS.

## 4. Datos personales

- **Lo mínimo:** nombre para mostrar, grupo, provincia y ciudad (nunca la dirección) y fechas de
  donación. El sexo es opcional y solo se usa para el máximo anual; si no se declara, se aplica el
  más conservador (3).
- **Consentimiento explícito** al crear el perfil, con la fecha guardada.
- **Borrado** desde "Mi cuenta": se borran el perfil y las donaciones cargadas por el donante. Las
  que registró un banco quedan como registro del banco.
- **No reemplaza la evaluación médica:** la app lo dice en cada pantalla donde habla de aptitud.
- **El grupo que elige un visitante en la portada** queda solo en su navegador (`localStorage`).

## 5. Despliegue

![Cómo se despliega: la CLI sube el código, Amplify lo compila en la nube, aplica las migraciones y publica en preview; production requiere OK explícito](img/despliegue.png)

- `aws amplifygen3 deploy` sube lo que está en git (nunca `.secrets/`, `amplify.local.json`,
  `.env*` ni `node_modules`). El build corre en Amplify con Node.js 24.
- Cada deploy aplica las migraciones nuevas y corre un control de RLS. **No corre los seeds:** los
  datos de cada provincia se cargan aparte con
  `aws amplifygen3 backend seed --env <entorno> --file seeds/<provincia>.sql`.
- **`preview`** es el entorno de prueba. **`production`** solo se despliega con OK explícito.
- **El rol del entorno** lo crea la CLI y trae `PowerUserAccess`, que usa el build. El código de la
  app en ejecución queda limitado por una política de sesión "scoped" a su propio backend. Se puede
  reemplazar por un rol a medida con `aws amplifygen3 env edit --role-arn`.

## 6. Desarrollo local

![Desarrollo local: next dev en el puerto 3000 y, en Docker, el contenedor del backend con Auth, Data API y PostgreSQL, más Mailpit para los mails de prueba](img/local.png)

`aws amplifygen3 local run` levanta el backend en Docker (Auth y Data API en `:3001`, PostgreSQL
en `:5432`), Mailpit para ver los mails de prueba en `:8025` y `next dev` en `:3000`. Los datos
quedan en tu máquina; nada se copia a la nube.

## 7. Costos

- **Plan Basic de Amplify: USD 0 por mes.** Incluye 5 horas de vCPU de cómputo, 100 horas de
  capacidad del backend, 2 GB de base, 1 millón de pedidos a la CDN y 100 GB de transferencia.
- **Si se pasa de un límite, se pausa en vez de cobrar.** No hay excedentes en Basic.
- **El backend se apaga solo** a los 5 minutos sin uso y vuelve en segundos. **En Basic, se pausa a
  los 7 días sin uso** y se reactiva con `aws amplifygen3 backend resume`.
- **Aparte:** los logs de CloudWatch (5 GB gratis por mes) y, en la fase 2, SES, Lambda y Bedrock,
  que se cobran por uso.

## 8. Fase 2: avisos por mail (activa en preview)

![Fase 2: EventBridge Scheduler dispara cada mañana una Lambda que lee la Data API con permisos de servidor y manda avisos por Amazon SES; un asistente en Bedrock responde dudas solo con criterios oficiales](img/avisos.png)

- **Avisos por mail** (código en [`functions/avisos`](../functions/avisos), infraestructura en
  [`infra/avisos`](../infra/avisos)): EventBridge Scheduler dispara cada mañana una Lambda que
  pregunta a la base quién necesita aviso y lo manda por Amazon SES:
  - **"Falta tu grupo":** su grupo está bajo o crítico en un banco de su provincia **que carga stock
    real** (nunca por stock de demostración), ya puede donar, no tiene turno y no recibió otro en 7
    días.
  - **"Ya podés volver a donar":** pasó el intervalo desde su última donación.
  - Solo a mails verificados y con los avisos activados. Cada aviso se registra en
    `notifications` **antes** de mandarse, con clave única: nunca se repite.
  - **La Lambda tiene lo mínimo:** sus logs, `amplifygen3:Connect` sobre una sola rama del backend
    (entra como `service_role` firmando con IAM) y `ses:SendEmail` solo desde el remitente. Los
    logs no tienen mails ni nombres.
  - **Estado:** activa en preview: corre todos los días a las 9 (hora de Córdoba) y manda de
    verdad. Probada con un envío real el 8/12/2026. SES está en sandbox (solo manda a direcciones
    verificadas, hasta 200 por día) y el remitente es una dirección de Gmail, así que los avisos
    llegan a spam: para donantes reales hacen falta un dominio propio con DKIM y salir del sandbox.
  - Pruebas: [`scripts/test-avisos.sh`](../scripts/test-avisos.sh) (seis donantes, cada regla).
- **"¿Puedo donar?":** un asistente en Bedrock que responde dudas (tatuajes, medicamentos) **solo
  con los criterios oficiales**, citando la fuente y derivando siempre al banco.

## 9. Limitaciones conocidas

- **El stock es de demostración** mientras ningún banco lo cargue en DonAR. Los bancos y las
  colectas sí son datos oficiales.
- **Córdoba:** está el banco de Capital y las colectas de diciembre de 2026. Faltan los 21
  hospitales del interior con hemoterapia, hasta tener una fuente con su nombre y dirección.
- **Los mosaicos de OpenStreetMap** alcanzan para una demo, pero su política no admite tráfico
  grande. Si DonAR crece, hay que pasar a Amazon Location u otro proveedor.
- **Los avisos llegan a spam** mientras el remitente sea una dirección de Gmail enviada desde SES.
  Hace falta un dominio propio (con DKIM de SES) y pedir a AWS salir del sandbox.
- **Si un envío falla** (por ejemplo, un destinatario no verificado en el sandbox), el aviso queda
  registrado igual y no se reintenta: se prefiere perder un aviso a mandarlo en loop.
- **Los mails del login** salen del remitente compartido de Amplify, con un máximo de 100 por día
  por cuenta y región. Para más, hace falta un servidor SMTP propio.
- **El alta del personal de un banco** la hace el administrador con una fila en `bank_staff` (ver
  [`CLAUDE.md`](../CLAUDE.md)); no hay pantalla para eso.
