-- Gera uma senha nova para o usuário do app e mostra no resultado.
-- Copie para a variável DATABASE_PASSWORD na Vercel. Rodar de novo troca a senha.
do $$
declare senha text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  -- Dá erro em 5 s em vez de esperar sem fim por outra consulta presa.
  perform set_config('lock_timeout', '5s', true);
  execute format('alter role calorias_app with login password %L', senha);
  perform set_config('calorias.senha', senha, false);
end $$;
select current_setting('calorias.senha') as "DATABASE_PASSWORD";
