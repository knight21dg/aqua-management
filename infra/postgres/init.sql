-- Application role: owns nothing and cannot bypass row-level security. Local password only.
CREATE ROLE aqua_app LOGIN PASSWORD 'local_app_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
