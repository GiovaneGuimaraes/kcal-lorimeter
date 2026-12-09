// GERADO por scripts/gen-local-migrations.mjs a partir de packages/db/migrations. Não edite.
export const localMigrations = {
  journal: {
    version: "7",
    dialect: "sqlite",
    entries: [
      {
        idx: 0,
        version: "6",
        when: 1794532681367,
        tag: "0000_init",
        breakpoints: true,
      },
      {
        idx: 1,
        version: "6",
        when: 1795998500433,
        tag: "0001_profile",
        breakpoints: true,
      },
      {
        idx: 2,
        version: "6",
        when: 1796599563243,
        tag: "0002_composicao",
        breakpoints: true,
      },
    ],
  },
  migrations: {
    m0000:
      "CREATE TABLE `daily_goals` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`kcal` integer NOT NULL,\n\t`proteina_g` real NOT NULL,\n\t`carbo_g` real NOT NULL,\n\t`gordura_g` real NOT NULL,\n\t`vigente_desde` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n);\n--> statement-breakpoint\nCREATE INDEX `daily_goals_user_vigente_idx` ON `daily_goals` (`user_id`,`vigente_desde`);--> statement-breakpoint\nCREATE TABLE `foods` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text,\n\t`nome` text NOT NULL,\n\t`apelidos` text NOT NULL,\n\t`kcal_100g` real NOT NULL,\n\t`proteina_100g` real NOT NULL,\n\t`carbo_100g` real NOT NULL,\n\t`gordura_100g` real NOT NULL,\n\t`porcao_padrao_g` real,\n\t`nome_porcao` text,\n\t`fonte` text NOT NULL,\n\t`criado_em` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n);\n--> statement-breakpoint\nCREATE INDEX `foods_user_idx` ON `foods` (`user_id`);--> statement-breakpoint\nCREATE TABLE `meal_entries` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`data` text NOT NULL,\n\t`refeicao` text NOT NULL,\n\t`food_id` text NOT NULL,\n\t`gramas` real NOT NULL,\n\t`kcal` real NOT NULL,\n\t`proteina_g` real NOT NULL,\n\t`carbo_g` real NOT NULL,\n\t`gordura_g` real NOT NULL,\n\t`origem` text NOT NULL,\n\t`voice_log_id` text,\n\t`criado_em` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,\n\tFOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE restrict,\n\tFOREIGN KEY (`voice_log_id`) REFERENCES `voice_logs`(`id`) ON UPDATE no action ON DELETE set null,\n\tCONSTRAINT \"meal_entries_origem_check\" CHECK(\"meal_entries\".\"origem\" in ('voz', 'texto', 'manual'))\n);\n--> statement-breakpoint\nCREATE INDEX `meal_entries_user_data_idx` ON `meal_entries` (`user_id`,`data`);--> statement-breakpoint\nCREATE TABLE `users` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`email` text NOT NULL,\n\t`nome` text NOT NULL,\n\t`senha_hash` text NOT NULL,\n\t`criado_em` text NOT NULL\n);\n--> statement-breakpoint\nCREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint\nCREATE TABLE `voice_logs` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`transcricao` text NOT NULL,\n\t`extracao_json` text,\n\t`status` text DEFAULT 'pendente' NOT NULL,\n\t`criado_em` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,\n\tCONSTRAINT \"voice_logs_status_check\" CHECK(\"voice_logs\".\"status\" in ('pendente', 'confirmado', 'descartado'))\n);\n--> statement-breakpoint\nCREATE INDEX `voice_logs_user_idx` ON `voice_logs` (`user_id`);",
    m0001:
      'CREATE TABLE `user_profiles` (\n\t`user_id` text PRIMARY KEY NOT NULL,\n\t`objetivo` text,\n\t`altura_cm` integer,\n\t`nascimento` text,\n\t`sexo_calculo` text,\n\t`atividade` text,\n\t`peso_alvo_kg` real,\n\t`ritmo` text,\n\t`onboarding_concluido_em` text,\n\t`onboarding_pulado_em` text,\n\t`atualizado_em` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,\n\tCONSTRAINT "user_profiles_objetivo_check" CHECK("user_profiles"."objetivo" is null or "user_profiles"."objetivo" in (\'perder\', \'manter\', \'ganhar\', \'acompanhar\')),\n\tCONSTRAINT "user_profiles_sexo_calculo_check" CHECK("user_profiles"."sexo_calculo" is null or "user_profiles"."sexo_calculo" in (\'feminino\', \'masculino\', \'nao_informado\')),\n\tCONSTRAINT "user_profiles_atividade_check" CHECK("user_profiles"."atividade" is null or "user_profiles"."atividade" in (\'sedentario\', \'leve\', \'moderado\', \'alto\', \'muito_alto\')),\n\tCONSTRAINT "user_profiles_ritmo_check" CHECK("user_profiles"."ritmo" is null or "user_profiles"."ritmo" in (\'lento\', \'padrao\', \'rapido\'))\n);\n--> statement-breakpoint\nCREATE TABLE `weight_logs` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`data` text NOT NULL,\n\t`peso_kg` real NOT NULL,\n\t`criado_em` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n);\n--> statement-breakpoint\nCREATE UNIQUE INDEX `weight_logs_user_data_unique` ON `weight_logs` (`user_id`,`data`);--> statement-breakpoint\n-- Editado à mão: o drizzle-kit gerava a recriação de daily_goals com INSERT ... SELECT "origem" FROM daily_goals,\n-- coluna que ainda não existe na tabela antiga (falha em todo banco existente). ADD COLUMN com CHECK de coluna é equivalente.\nALTER TABLE `daily_goals` ADD `origem` text DEFAULT \'manual\' NOT NULL CONSTRAINT "daily_goals_origem_check" CHECK("origem" in (\'manual\', \'sugerida\'));',
    m0002:
      '-- Editado à mão: o drizzle-kit gerava a recriação de user_profiles (copia, apaga e renomeia a tabela). Colunas\n-- novas anuláveis com CHECK de coluna são equivalentes via ADD COLUMN, sem recriar nada (idempotência pelo migrator).\nALTER TABLE `user_profiles` ADD `tipo_corpo` integer CONSTRAINT "user_profiles_tipo_corpo_check" CHECK("tipo_corpo" is null or "tipo_corpo" between 1 and 6);--> statement-breakpoint\nALTER TABLE `user_profiles` ADD `gordura_pct` real CONSTRAINT "user_profiles_gordura_pct_check" CHECK("gordura_pct" is null or "gordura_pct" between 3 and 60);\n',
  },
};
