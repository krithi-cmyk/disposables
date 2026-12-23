#!/bin/bash
# Load test: N virtual users hitting the database as the public role, in parallel. Local only.
H=${PGHOST:-/tmp/pg}; [ "$H" != "/tmp/pg" ] && { echo "Refusing: local test database only"; exit 1; }
Q="psql -h /tmp/pg -p 5499 -U postgres -d crt -q"
N=$1; DUP=$2
$Q -c "delete from webinar_registrations"
for i in $(seq 1 $N); do
  e="u$i@x.com"; [ $i -le $DUP ] && e="u$((i+1000))@x.com" && [ $((i%2)) -eq 0 ] && e="u$((i-1+1000))@x.com"
  ( $Q -c "set role anon; insert into webinar_registrations(full_name,role,college,mobile,email,consent) values ('User $i','Student','Load College','9999999999','$e',true)" >/dev/null 2>&1 ) &
done; wait
$Q -Atc "select count(*), count(distinct lower(email)) from webinar_registrations"
