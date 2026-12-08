# DonAR

App para donantes de sangre voluntarios en Argentina. Desde la Resolución 536/2026 ya no se puede
exigir a las familias que consigan donantes de reposición, y el sistema depende solo de donantes
voluntarios y habituales. DonAR muestra qué grupos le faltan a cada banco de sangre cercano, avisa
al donante cuando falta su grupo, le reserva turno y le recuerda cuándo puede volver a donar.

@AGENTS.md

## Reglas (no negociables)

1. **Sin atribución a Claude.** Nada de `Co-Authored-By`, "Generated with Claude Code" ni links de
   sesión en commits, PRs ni archivos. Los commits van a nombre del autor del repo, con su
   identidad noreply de GitHub (configurada solo en este repo).
2. **El repo es público.** Nada de secretos, account IDs, ARNs, URLs de backend ni claves en el
   código. `.secrets/`, `amplify.local.json`, `.amplify/` y `.env*` están en `.gitignore`.
3. **Nada se crea en AWS sin OK explícito.** Antes de `aws amplifygen3 create`, `deploy`,
   integraciones o cualquier recurso: `aws sts get-caller-identity --profile f1var`, mostrar qué se
   crea y esperar el OK. Borrar una app es permanente (base, backups y usuarios).
4. **Cuidar los créditos:** plan Basic de Amplify (USD 0), nada prendido 24/7. El backend se apaga
   solo a los 5 min sin uso; en Basic se pausa a los 7 días sin uso y se reactiva con
   `aws amplifygen3 backend resume`.
5. **Datos de salud:** guardar lo mínimo (grupo, zona, contacto, fechas de donación), con
   consentimiento explícito y RLS en todas las tablas. La app **no reemplaza la evaluación médica**
   del banco de sangre: cualquier criterio de aptitud se cita de la fuente oficial y deriva al banco.
6. **Stock de demostración marcado como tal.** Mientras no haya un banco real cargando datos, el
   stock se muestra con la etiqueta "datos de demostración".
7. Responder en español rioplatense.

## Desarrollo

```bash
npm ci
aws amplifygen3 local run      # backend local (Docker) + migraciones + next dev en :3000
npm run lint && npm run build
```

- Amplify **Gen 3** (`amplify.jsonc`, `aws amplifygen3`). No usar comandos de Gen 2
  (`npx ampx`, `npm create amplify`).
- Tablas: `aws amplifygen3 local migration create --description "..."` y SQL en `migrations/`,
  siempre con `enable row level security`, políticas y `grant` explícitos.
- **Con `local run` prendido, una migración nueva se aplica apenas se crea, aunque esté vacía.**
  Escribí el SQL con el stack apagado, o usá `local migration apply --sql "..." --migration-name`.
  Una migración aplicada no se edita nunca (`checksum_mismatch`): se escribe otra.
- Datos de referencia por provincia en `seeds/<provincia>.sql` (idempotentes, con la fuente
  citada): `aws amplifygen3 local backend seed --file seeds/cordoba.sql`. El stock de esos
  bancos es de demostración (`is_demo = true`).
- Pruebas de permisos: `scripts/test-rls.sh` (con el stack local prendido).
- Región: us-east-1 (Amplify Gen 3 no está en sa-east-1). Perfil AWS: `f1var`.

## Infraestructura (Terraform)

Fuera de Amplify, en `infra/`, con estado en el bucket `donar-tfstate-<cuenta>` (lo crea
`infra/bootstrap`). Los valores reales van en `terraform.tfvars` y `backend.tfbackend` locales
(en `.gitignore`; hay `.example`). Perfil `f1var-tf`. Regla 3 de siempre: identidad, plan y OK
antes de cada apply.

```bash
npm run build:avisos                      # empaqueta la Lambda en functions/avisos/dist
cd infra/avisos && terraform init -backend-config=backend.tfbackend && terraform plan
```

- **Avisos** (`infra/avisos`): Lambda `donar-avisos-<env>` + EventBridge Scheduler + identidad
  de SES. Arranca con `dry_run = true` y `schedule_enabled = false`. Probar a mano:
  `aws lambda invoke --function-name donar-avisos-preview --payload '{"dryRun":true}' ...`.
- La cuenta tiene el mínimo de concurrencia de Lambda (10): no se puede reservar concurrencia.

## Personal de bancos

Una cuenta pasa a ser personal de un banco con una fila en `bank_staff` (los permisos salen de
esa tabla, nunca del token). La persona tiene que registrarse y verificar su mail primero:

```bash
id=$(aws amplifygen3 local backend user get --email persona@banco.org --output json | jq -r .Id)
aws amplifygen3 local db query "insert into public.bank_staff (user_id, bank_id) values ('$id', <bank_id>)"
```

En un ambiente desplegado, lo mismo con `backend user get --env <env>` y `db query --env <env>`
(en `production`, con OK explícito). Cuando un banco cargue su stock real, sacarle `is_demo`.

## Criterios oficiales usados

- Intervalo mínimo entre donaciones de sangre entera: 2 meses. Máximo por año: 4 (hombres) y
  3 (mujeres). Fuente: argentina.gob.ar/salud/donarsangre/preguntas.
