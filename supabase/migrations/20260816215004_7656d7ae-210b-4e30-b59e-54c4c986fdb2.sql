CREATE TABLE public.pockets (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'g',
  icon text NOT NULL DEFAULT '💰',
  balance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pockets TO authenticated;
GRANT ALL ON public.pockets TO service_role;
ALTER TABLE public.pockets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pockets owner all" ON public.pockets FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER pockets_touch BEFORE UPDATE ON public.pockets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.pocket_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pocket_id uuid NOT NULL REFERENCES public.pockets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('in','out')),
  amount numeric NOT NULL CHECK (amount > 0),
  note text,
  date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pocket_tx_pocket_idx ON public.pocket_transactions (pocket_id, date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pocket_transactions TO authenticated;
GRANT ALL ON public.pocket_transactions TO service_role;
ALTER TABLE public.pocket_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pocket tx owner all" ON public.pocket_transactions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());