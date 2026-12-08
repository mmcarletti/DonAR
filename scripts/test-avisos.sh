#!/usr/bin/env bash
# Prueba los avisos por mail contra el stack LOCAL (aws amplifygen3 local run). Crea seis donantes
# de prueba que cubren cada regla, corre los avisos (los mails van a Mailpit) y verifica quién
# recibió qué. Al final borra todo y deja el banco como estaba.
#
# Uso: scripts/test-avisos.sh
set -euo pipefail
cd "$(dirname "$0")/.."

RUN=$(date +%s)
PASS="T$(openssl rand -hex 12)!"
TODAY=$(TZ=America/Argentina/Cordoba date +%F)
fails=0

sql() { aws amplifygen3 local db query "$1" >/dev/null; }
q1()  { aws amplifygen3 local db query "$1" | jq -r '.[0] | to_entries[0].value'; }
mail_of() { echo "$1-$RUN@donar.test"; }

BANK=$(q1 "select id from public.blood_banks where province = 'Córdoba' order by id limit 1")
WAS_DEMO=$(q1 "select case when is_demo then 'true' else 'false' end from public.blood_banks where id = $BANK")
OLD_0NEG=$(q1 "select level from public.blood_stock where bank_id = $BANK and blood_group = '0-'")

cleanup() {
  for n in ana beto caro dani eli fede; do
    aws amplifygen3 local backend user delete --email "$(mail_of $n)" --yes >/dev/null 2>&1 || true
  done
  sql "update public.blood_banks set is_demo = $WAS_DEMO where id = $BANK" || true
  sql "update public.blood_stock set level = '$OLD_0NEG' where bank_id = $BANK and blood_group = '0-'" || true
}
trap cleanup EXIT

donor() { # nombre grupo sexo notify verificado
  local email; email=$(mail_of "$1")
  if [ "$5" = si ]; then
    printf %s "$PASS" | aws amplifygen3 local backend user create --email "$email" --name "$1" --email-verified >/dev/null
  else
    printf %s "$PASS" | aws amplifygen3 local backend user create --email "$email" --name "$1" >/dev/null
  fi
  local id; id=$(q1 "select id from auth.\"user\" where email = '$email'")
  [ -n "$id" ] && [ "$id" != null ] || { echo "no se pudo crear $1" >&2; exit 1; }
  sql "insert into public.donors (user_id, display_name, blood_group, sex, province, city, notify_by_email)
       values ('$id', initcap('$1'), '$2', '$3', 'Córdoba', 'Córdoba', $4)"
  echo "$id"
}

expect() { # descripción esperado obtenido
  if [ "$2" = "$3" ]; then echo "  ok   $1"; else echo "  FAIL $1 -> esperaba '$2', dio '$3'"; fails=$((fails+1)); fi
}

pending() { # donor_id -> tipo de aviso pendiente o "nada"
  local k; k=$(aws amplifygen3 local db query "select kind from public.pending_notifications('$TODAY') where donor_id = '$1'" | jq -r '.[0].kind // "nada"')
  echo "$k"
}

echo "Preparando seis donantes de prueba…"
sql "update public.blood_stock set level = 'critico' where bank_id = $BANK and blood_group = '0-'"
ANA=$(donor ana 0- F true si)
BETO=$(donor beto A+ M true si)
CARO=$(donor caro 0- F false si)
DANI=$(donor dani 0- F true no)
ELI=$(donor eli 0- F true si)
FEDE=$(donor fede B+ M true si)
sql "insert into public.donations (donor_id, donated_on, self_reported) values
     ('$BETO', '$TODAY'::date - 90, true), ('$FEDE', '$TODAY'::date - 30, true)"
sql "insert into public.appointments (donor_id, bank_id, slot_at) values ('$ELI', $BANK, now() + interval '3 days')"

echo "Con el banco en demostración"
sql "update public.blood_banks set is_demo = true where id = $BANK"
expect "Ana no recibe 'falta tu grupo' por stock de demo" nada "$(pending "$ANA")"
expect "Beto igual recibe 'ya podés volver'" podes_volver "$(pending "$BETO")"

echo "Con el banco cargando stock real"
sql "update public.blood_banks set is_demo = false where id = $BANK"
expect "Ana: falta su grupo y ya puede donar" falta_grupo "$(pending "$ANA")"
expect "Beto: pasaron 2 meses de su última donación" podes_volver "$(pending "$BETO")"
expect "Caro: desactivó los avisos" nada "$(pending "$CARO")"
expect "Dani existe y tiene perfil" 1 "$(q1 "select count(*) from public.donors where user_id = '$DANI'")"
expect "Dani: no verificó su mail" nada "$(pending "$DANI")"
expect "Eli: ya tiene turno" nada "$(pending "$ELI")"
expect "Fede: donó hace un mes" nada "$(pending "$FEDE")"

echo "Envío (a Mailpit)"
curl -s -X DELETE http://localhost:8025/api/v1/messages >/dev/null
OUT=$(node functions/avisos/local.ts --today "$TODAY" 2>&1 | tail -1)
expect "se mandaron 2 avisos" "2" "$(echo "$OUT" | grep -o "sent: [0-9]*" | grep -o "[0-9]*")"
SUBJECTS=$(curl -s http://localhost:8025/api/v1/messages | jq -r '[.messages[] | .To[0].Address + " | " + .Subject] | sort | join("\n")')
expect "Ana recibió el de falta de 0−" "1" "$(echo "$SUBJECTS" | grep -c "$(mail_of ana) | Falta sangre 0−")"
expect "Beto recibió el de volver a donar" "1" "$(echo "$SUBJECTS" | grep -c "$(mail_of beto) | Ya podés volver")"

echo "Segunda corrida el mismo día"
OUT=$(node functions/avisos/local.ts --today "$TODAY" 2>&1 | tail -1)
expect "no repite avisos" "0" "$(echo "$OUT" | grep -o "pending: [0-9]*" | grep -o "[0-9]*")"

echo
if [ "$fails" -eq 0 ]; then echo "Todas las pruebas pasaron."; else echo "$fails prueba(s) fallaron."; exit 1; fi
