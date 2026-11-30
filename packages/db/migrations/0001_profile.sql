CREATE TABLE `user_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`objetivo` text,
	`altura_cm` integer,
	`nascimento` text,
	`sexo_calculo` text,
	`atividade` text,
	`peso_alvo_kg` real,
	`ritmo` text,
	`onboarding_concluido_em` text,
	`onboarding_pulado_em` text,
	`atualizado_em` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_profiles_objetivo_check" CHECK("user_profiles"."objetivo" is null or "user_profiles"."objetivo" in ('perder', 'manter', 'ganhar', 'acompanhar')),
	CONSTRAINT "user_profiles_sexo_calculo_check" CHECK("user_profiles"."sexo_calculo" is null or "user_profiles"."sexo_calculo" in ('feminino', 'masculino', 'nao_informado')),
	CONSTRAINT "user_profiles_atividade_check" CHECK("user_profiles"."atividade" is null or "user_profiles"."atividade" in ('sedentario', 'leve', 'moderado', 'alto', 'muito_alto')),
	CONSTRAINT "user_profiles_ritmo_check" CHECK("user_profiles"."ritmo" is null or "user_profiles"."ritmo" in ('lento', 'padrao', 'rapido'))
);
--> statement-breakpoint
CREATE TABLE `weight_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`data` text NOT NULL,
	`peso_kg` real NOT NULL,
	`criado_em` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weight_logs_user_data_unique` ON `weight_logs` (`user_id`,`data`);--> statement-breakpoint
-- Editado à mão: o drizzle-kit gerava a recriação de daily_goals com INSERT ... SELECT "origem" FROM daily_goals,
-- coluna que ainda não existe na tabela antiga (falha em todo banco existente). ADD COLUMN com CHECK de coluna é equivalente.
ALTER TABLE `daily_goals` ADD `origem` text DEFAULT 'manual' NOT NULL CONSTRAINT "daily_goals_origem_check" CHECK("origem" in ('manual', 'sugerida'));