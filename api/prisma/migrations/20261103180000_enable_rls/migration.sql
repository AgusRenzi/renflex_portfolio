-- Supabase publica las tablas de `public` por su propia API (PostgREST). Sin políticas, RLS la deja sin acceso.
-- La API de Renflex entra con el usuario dueño de las tablas, al que RLS no le aplica.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
