BEGIN;
CREATE SCHEMA IF NOT EXISTS identidad;
CREATE SCHEMA IF NOT EXISTS produccion;
CREATE SCHEMA IF NOT EXISTS inventario;
CREATE TABLE IF NOT EXISTS identidad.users(
 uid text PRIMARY KEY, name text NOT NULL, email text NOT NULL, role text NOT NULL CHECK(role IN ('EMPLEADO','JEFE','SUPERVISOR')),
 status text NOT NULL CHECK(status IN ('PENDIENTE','ACTIVO','RECHAZADO','ELIMINADO')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_supervisor ON identidad.users(role) WHERE role='SUPERVISOR';
CREATE TABLE IF NOT EXISTS identidad.audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), uid text NOT NULL, username text NOT NULL,
 module text NOT NULL, action text NOT NULL, entity text NOT NULL, detail jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS produccion.events(
 id uuid PRIMARY KEY, name text NOT NULL, type text NOT NULL CHECK(type IN ('FERIA','FESTIVAL','PERSONALIZADO')),
 observations text NOT NULL DEFAULT '', state text NOT NULL CHECK(state IN ('PENDIENTE','EN_PROCESO','COMPLETADA')),
 lines jsonb NOT NULL, entries jsonb NOT NULL DEFAULT '[]', completion jsonb, revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS inventario.stock(
 key text PRIMARY KEY, balance bigint NOT NULL DEFAULT 0, meta jsonb NOT NULL DEFAULT '{}',
 CHECK (balance >= 0 OR key::jsonb->>0='roseta')
);
CREATE TABLE IF NOT EXISTS inventario.movements(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), key text NOT NULL, delta bigint NOT NULL,
 event_id uuid, event_name text, uid text NOT NULL, username text NOT NULL, action text NOT NULL, note text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS moves_key ON inventario.movements(key,at DESC);
CREATE INDEX IF NOT EXISTS moves_event ON inventario.movements(event_id,key);
CREATE INDEX IF NOT EXISTS audit_at ON identidad.audit(at DESC);
CREATE OR REPLACE FUNCTION identidad.no_change_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Registro histórico inmutable'; END; $$;
DROP TRIGGER IF EXISTS audit_immutable ON identidad.audit;
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON identidad.audit FOR EACH ROW EXECUTE FUNCTION identidad.no_change_audit();
DROP TRIGGER IF EXISTS movements_immutable ON inventario.movements;
CREATE TRIGGER movements_immutable BEFORE UPDATE OR DELETE ON inventario.movements FOR EACH ROW EXECUTE FUNCTION identidad.no_change_audit();
-- Ni el frontend ni los roles públicos de Supabase acceden directamente a estos esquemas.
REVOKE ALL ON SCHEMA identidad,produccion,inventario FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA identidad,produccion,inventario FROM PUBLIC;
INSERT INTO inventario.stock(key)
SELECT '["roseta","'||t||'","'||c||'"]'
FROM unnest(ARRAY['CORRIENTE','AMERICANA']) t CROSS JOIN unnest(ARRAY['azul','rojo','amarillo','verde','blanco','morado']) c
ON CONFLICT DO NOTHING;
COMMIT;
