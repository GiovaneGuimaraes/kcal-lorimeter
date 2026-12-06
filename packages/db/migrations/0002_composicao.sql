-- Editado à mão: o drizzle-kit gerava a recriação de user_profiles (copia, apaga e renomeia a tabela). Colunas
-- novas anuláveis com CHECK de coluna são equivalentes via ADD COLUMN, sem recriar nada (idempotência pelo migrator).
ALTER TABLE `user_profiles` ADD `tipo_corpo` integer CONSTRAINT "user_profiles_tipo_corpo_check" CHECK("tipo_corpo" is null or "tipo_corpo" between 1 and 6);--> statement-breakpoint
ALTER TABLE `user_profiles` ADD `gordura_pct` real CONSTRAINT "user_profiles_gordura_pct_check" CHECK("gordura_pct" is null or "gordura_pct" between 3 and 60);
