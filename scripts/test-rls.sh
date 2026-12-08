#!/usr/bin/env bash
# Prueba las políticas de RLS contra el stack LOCAL (aws amplifygen3 local run), como usuarios
# reales a través de la Data API. Crea tres usuarios de prueba (donante A, donante B y personal
# del banco 1), un par de bancos demo y los borra al final.
#
# Uso: scripts/test-rls.sh
set -euo pipefail

API=${API:-http://localhost:3001}
KEY=hpk_v1.local
PASS="T$(openssl rand -hex 12)!"
RUN=$(date +%s)
A="donante-a-$RUN@example.com"; B="donante-b-$RUN@example.com"; S="personal-$RUN@example.com"
JAR=$(mktemp -d)
fails=0

sql() { aws amplifygen3 local db query "$1" >/dev/null; }
q1()  { aws amplifygen3 local db query "$1" | jq -r '.[0] | to_entries[0].value'; }

cleanup() {
  for e in "$A" "$B" "$S"; do aws amplifygen3 local backend user delete --email "$e" --yes >/dev/null 2>&1 || true; done
  sql "delete from public.blood_banks where name like 'TEST-$RUN-%'" || true
  rm -rf "$JAR"
}
trap cleanup EXIT

signup() { # email nombre -> imprime el JWT
  # Se crean ya verificados: el backend exige verificar el mail antes de ingresar.
  printf %s "$PASS" | aws amplifygen3 local backend user create --email "$1" --name "$2" --email-verified >/dev/null
  curl -s -c "$JAR/$2" -X POST "$API/auth/sign-in/email" -H "apikey: $KEY" -H 'content-type: application/json' \
    -d "$(jq -n --arg e "$1" --arg p "$PASS" '{email:$e,password:$p}')" >/dev/null
  curl -s -b "$JAR/$2" -H "apikey: $KEY" "$API/auth/token" | jq -r '.token'
}

call() { # jwt metodo ruta [body] -> imprime "status body"
  local jwt=$1 m=$2 path=$3 body=${4:-}
  local args=(-s -o "$JAR/out" -w '%{http_code}' -X "$m" "$API$path" -H "apikey: $KEY"
    -H 'content-type: application/json' -H 'Prefer: return=representation')
  [ "$jwt" != anon ] && args+=(-H "Authorization: Bearer $jwt")
  [ -n "$body" ] && args+=(-d "$body")
  curl "${args[@]}"
  printf ' %s' "$(cat "$JAR/out")"
}

expect() { # descripción patrón jwt método ruta [body]
  local desc=$1 pat=$2 res; shift 2
  res=$(call "$@")
  if [[ "$res" =~ $pat ]]; then echo "  ok   $desc"; else echo "  FAIL $desc -> $res"; fails=$((fails+1)); fi
}

echo "Preparando datos…"
sql "insert into public.blood_banks (name, province, city, address, lat, lng) values
  ('TEST-$RUN-1', 'Córdoba', 'Córdoba', 'x', -31.4, -64.2), ('TEST-$RUN-2', 'Córdoba', 'Córdoba', 'y', -31.4, -64.2)"
B1=$(q1 "select id from public.blood_banks where name = 'TEST-$RUN-1'")
B2=$(q1 "select id from public.blood_banks where name = 'TEST-$RUN-2'")
sql "insert into public.blood_stock (bank_id, blood_group) values ($B1, '0-'), ($B2, '0-')"

JA=$(signup "$A" a); JB=$(signup "$B" b); JS=$(signup "$S" s)
SID=$(q1 "select id from auth.\"user\" where email = '$S'")
AID=$(q1 "select id from auth.\"user\" where email = '$A'")
sql "insert into public.bank_staff (user_id, bank_id) values ('$SID', $B1)"

echo "Público"
expect "sin login se ve el stock"                     '^200 \[\{' anon GET "/rest/blood_stock?bank_id=eq.$B1"
expect "sin login no se ven donantes"                 '^401'      anon GET '/rest/donors'
expect "sin login no se puede cambiar el stock"       '^401'      anon PATCH "/rest/blood_stock?bank_id=eq.$B1" '{"level":"critico"}'

echo "Donantes"
expect "A crea su perfil"                             '^201'      "$JA" POST /rest/donors '{"display_name":"Ana","blood_group":"0-","sex":"F","province":"Córdoba","city":"Córdoba"}'
expect "B crea su perfil"                             '^201'      "$JB" POST /rest/donors '{"display_name":"Beto","blood_group":"A+","sex":"M","province":"Córdoba","city":"Córdoba"}'
expect "A no puede crear un perfil a nombre de B"     '^(403|409)' "$JA" POST /rest/donors "{\"user_id\":\"$SID\",\"display_name\":\"X\",\"province\":\"x\",\"city\":\"x\"}"
expect "B ve solo su perfil, no el de A"              '^200 \[\{"display_name":"Beto"\}\]$' "$JB" GET '/rest/donors?select=display_name'
expect "A reserva turno en el banco 1"                '^201'      "$JA" POST /rest/appointments "{\"bank_id\":$B1,\"slot_at\":\"2099-01-01T12:00:00Z\"}"
expect "A no puede tener dos turnos activos"          '^(403|409)' "$JA" POST /rest/appointments "{\"bank_id\":$B1,\"slot_at\":\"2099-01-02T12:00:00Z\"}"
expect "A no puede marcarse 'asistió'"                '^(403|409)' "$JA" PATCH "/rest/appointments?donor_id=eq.$AID" '{"status":"asistio"}'
expect "B no ve el turno de A"                        '^200 \[\]$' "$JB" GET '/rest/appointments'
expect "A no puede cambiar el stock"                  '^200 \[\]$' "$JA" PATCH "/rest/blood_stock?bank_id=eq.$B1" '{"level":"critico"}'
expect "A carga una donación previa"                  '^201'      "$JA" POST /rest/donations "{\"donor_id\":\"$AID\",\"donated_on\":\"$(date -v-20d +%F)\",\"self_reported\":true}"
expect "A no puede registrar una donación 'del banco'" '^(403|409)' "$JA" POST /rest/donations "{\"donor_id\":\"$AID\",\"bank_id\":$B1,\"donated_on\":\"$(date +%F)\",\"self_reported\":false}"
NEXT_ON=$(date -v-20d -v+2m +%F)
expect "A ve cuándo puede volver (20 días atrás + 2 meses)" "\"next_possible_on\":\"$NEXT_ON\"" "$JA" POST /rest/rpc/my_next_donation '{}'

echo "Personal del banco 1"
expect "cambia el stock de su banco"                  '^200 \[\{.*"critico"' "$JS" PATCH "/rest/blood_stock?bank_id=eq.$B1" '{"level":"critico"}'
expect "no cambia el stock de otro banco"             '^200 \[\]$' "$JS" PATCH "/rest/blood_stock?bank_id=eq.$B2" '{"level":"critico"}'
expect "ve el turno de A en su banco"                 '^200 \[\{'  "$JS" GET "/rest/appointments?bank_id=eq.$B1"
expect "ve nombre y grupo de A"                       '"blood_group":"0-"' "$JS" GET '/rest/donors?select=display_name,blood_group'
expect "no ve a B (sin turno en su banco)"            '^200 \[\{"display_name":"Ana"\}\]$' "$JS" GET '/rest/donors?select=display_name'
expect "marca 'asistió'"                              '^200 \[\{.*"asistio"' "$JS" PATCH "/rest/appointments?bank_id=eq.$B1" '{"status":"asistio"}'
expect "registra la donación de A en su banco"        '^201'       "$JS" POST /rest/donations "{\"donor_id\":\"$AID\",\"bank_id\":$B1,\"donated_on\":\"$(date +%F)\"}"
expect "no registra donaciones en otro banco"         '^(403|409)' "$JS" POST /rest/donations "{\"donor_id\":\"$AID\",\"bank_id\":$B2,\"donated_on\":\"$(date +%F)\"}"
expect "marca 'tu sangre ayudó'"                      '^200 \[\{.*"used_at":"2' "$JS" PATCH "/rest/donations?bank_id=eq.$B1" "{\"used_at\":\"$(date -u +%FT%TZ)\"}"
expect "A ve que su sangre ayudó"                     '"used_at":"2' "$JA" GET '/rest/donations?self_reported=is.false'

echo
if [ "$fails" -eq 0 ]; then echo "Todas las pruebas pasaron."; else echo "$fails prueba(s) fallaron."; exit 1; fi
