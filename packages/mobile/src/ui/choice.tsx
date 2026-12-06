import { Pressable, StyleSheet, Text, View } from "react-native";
import { textStyles, theme } from "./theme";

const c = theme.color;

type Option<T extends string> = { value: T; label: string };

type SegmentedRowProps<T extends string> = {
  /** Nome do grupo, mostrado acima e lido pelo leitor de tela (ex.: "Refeição"). */
  label: string;
  options: readonly Option<T>[];
  value: NoInfer<T> | null;
  onChange(value: NoInfer<T>): void;
  disabled?: boolean;
};

/**
 * Escolha única entre poucas opções (refeição, unidade): faixa de largura total em colunas iguais,
 * divisórias de 3 px, opção marcada com fundo `accent`.
 */
export function SegmentedRow<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: SegmentedRowProps<T>) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
        {options.map((opt, i) => {
          const checked = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: !!disabled }}
              disabled={disabled}
              onPress={() => onChange(opt.value)}
              style={[styles.segment, i > 0 && styles.divider, checked && styles.checked]}
            >
              <Text
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[styles.text, disabled && !checked && styles.textOff]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: { ...textStyles.label, color: c.ink },
  row: {
    flexDirection: "row",
    alignSelf: "stretch",
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    borderRadius: theme.radius,
    backgroundColor: c.paper,
  },
  segment: {
    flex: 1,
    minHeight: theme.touch,
    paddingHorizontal: 4,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: { borderLeftWidth: theme.border.heavy, borderColor: c.ink },
  checked: { backgroundColor: c.accent },
  text: {
    ...textStyles.label,
    fontSize: 13,
    textAlign: "center",
    color: c.ink,
  },
  textOff: { color: c.textFaint },
});

type ListOption<T extends string> = {
  value: T;
  label: string;
  descricao: string;
  /** Linhas extras abaixo da descrição (ex.: efeito e contrapartida de um ritmo). */
  detalhes?: readonly string[];
  /** Selo ao lado do rótulo (ex.: "Recomendado"). */
  selo?: string;
};

type OptionListProps<T extends string> = {
  /** Nome do grupo lido pelo leitor de tela (ex.: "Objetivo"). */
  label: string;
  options: readonly ListOption<T>[];
  value: NoInfer<T> | null;
  onChange(value: NoInfer<T>): void;
  disabled?: boolean;
};

/**
 * Escolha única com explicação (objetivo, nível de atividade): lista vertical de rádios de largura
 * total, borda 3, opção marcada com fundo `accent`; rótulo display maiúsculo + linha mono. O nome
 * acessível de cada rádio é o `label`; a explicação vai como dica (`accessibilityHint`).
 */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: OptionListProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={list.box}>
      {options.map((opt, i) => {
        const checked = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityLabel={opt.label}
            accessibilityHint={[opt.selo, opt.descricao, ...(opt.detalhes ?? [])]
              .filter(Boolean)
              .join(". ")}
            accessibilityState={{ checked, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              list.option,
              i > 0 && list.divider,
              (checked || (pressed && !disabled)) && styles.checked,
            ]}
          >
            <View style={[list.radio, checked && list.radioChecked]} />
            <View style={list.text}>
              <View style={list.titulo}>
                <Text style={list.label}>{opt.label}</Text>
                {opt.selo ? (
                  <View style={list.selo}>
                    <Text style={list.seloText}>{opt.selo.toUpperCase()}</Text>
                  </View>
                ) : null}
              </View>
              {opt.descricao ? <Text style={list.descricao}>{opt.descricao}</Text> : null}
              {opt.detalhes?.map((d) => (
                <Text key={d} style={list.descricao}>
                  {d}
                </Text>
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const list = StyleSheet.create({
  box: {
    alignSelf: "stretch",
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    borderRadius: theme.radius,
    backgroundColor: c.paper,
  },
  option: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: theme.space.row,
  },
  divider: { borderTopWidth: theme.border.heavy, borderColor: c.ink },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    backgroundColor: c.paper,
  },
  radioChecked: { backgroundColor: c.ink },
  text: { flex: 1, gap: 4 },
  titulo: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  label: { ...textStyles.mealTitle, color: c.ink },
  selo: {
    borderWidth: 2,
    borderColor: c.ink,
    borderRadius: theme.radius,
    backgroundColor: c.ink,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  seloText: { ...textStyles.label, fontSize: 11, color: c.accent },
  descricao: { ...textStyles.line, fontSize: 13, color: c.textMuted },
});
