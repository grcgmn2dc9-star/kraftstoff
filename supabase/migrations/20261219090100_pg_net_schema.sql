-- Move pg_net out of the public schema (its functions stay in schema "net").
drop extension if exists pg_net;
create extension pg_net schema extensions;
