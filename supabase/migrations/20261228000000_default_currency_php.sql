-- New accounts start in Philippine Peso. Existing profiles keep the currency they have.
alter table public.profiles alter column currency set default 'PHP';
