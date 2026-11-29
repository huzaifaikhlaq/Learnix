#!/bin/sh
set -eu

psql \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 \
  --set=identity_password="$IDENTITY_DB_PASSWORD" \
  --set=core_password="$CORE_DB_PASSWORD" \
  --set=media_password="$MEDIA_DB_PASSWORD" \
  --set=billing_password="$BILLING_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE identity_user LOGIN PASSWORD %L', :'identity_password') \gexec
SELECT format('CREATE ROLE core_user LOGIN PASSWORD %L', :'core_password') \gexec
SELECT format('CREATE ROLE media_user LOGIN PASSWORD %L', :'media_password') \gexec
SELECT format('CREATE ROLE billing_user LOGIN PASSWORD %L', :'billing_password') \gexec

CREATE DATABASE learnix_identity OWNER identity_user;
CREATE DATABASE learnix_core OWNER core_user;
CREATE DATABASE learnix_media OWNER media_user;
CREATE DATABASE learnix_billing OWNER billing_user;

REVOKE ALL ON DATABASE learnix_identity FROM PUBLIC;
REVOKE ALL ON DATABASE learnix_core FROM PUBLIC;
REVOKE ALL ON DATABASE learnix_media FROM PUBLIC;
REVOKE ALL ON DATABASE learnix_billing FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE learnix_identity TO identity_user;
GRANT CONNECT, TEMPORARY ON DATABASE learnix_core TO core_user;
GRANT CONNECT, TEMPORARY ON DATABASE learnix_media TO media_user;
GRANT CONNECT, TEMPORARY ON DATABASE learnix_billing TO billing_user;

\connect learnix_identity
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO identity_user;
\connect learnix_core
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO core_user;
\connect learnix_media
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO media_user;
\connect learnix_billing
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO billing_user;
SQL
