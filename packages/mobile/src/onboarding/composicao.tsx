import type { SexoCalculo } from "@kcal/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polygon, Rect } from "react-native-svg";
import { Field } from "../ui/components";
import { Decorativo } from "../ui/decorative";
import { textStyles, theme } from "../ui/theme";
import { medidasSilhueta, rotuloFaixa, SILHUETA_VIEWBOX, TIPOS_CORPO } from "./silhuetas";
import { Nota } from "./step-layout";

const c = theme.color;
const TRACO = 3;

export const TEXTO_POR_QUE_COMPOSICAO =
  "Ajuda a estimar melhor o seu gasto: músculo e gordura pesam diferente. É opcional, e é uma estimativa.";
export const TEXTO_SEXO_TROCADO =
  "Você trocou o sexo para o cálculo: as faixas das silhuetas mudam, então desmarcamos a silhueta. Escolha de novo, se quiser.";
export const TEXTO_PRIORIDADE_GORDURA =
  "Se você informar o percentual, ele vale mais que a figura.";

/**
 * Figura única, sem rosto, em traço preto grosso e formas simples (decorativa: o botão que a contém
 * tem o nome acessível). Ombros, cintura, quadril e braços vêm de `medidasSilhueta`.
 */
export function SilhuetaCorpo({
  tipo,
  sexo,
  altura = 120,
}: {
  tipo: number;
  sexo: SexoCalculo;
  altura?: number;
}) {
  const m = medidasSilhueta(tipo, sexo);
  if (!m) return null;
  const cx = SILHUETA_VIEWBOX.largura / 2;
  const topoTronco = 25;
  const cinturaY = 54;
  const quadrilY = 64;
  const chao = 106;
  const pernaW = m.quadril * 0.44;
  const tronco = [
    [cx - m.ombros / 2, topoTronco],
    [cx + m.ombros / 2, topoTronco],
    [cx + m.cintura / 2, cinturaY],
    [cx + m.quadril / 2, quadrilY],
    [cx - m.quadril / 2, quadrilY],
    [cx - m.cintura / 2, cinturaY],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");
  const forma = { stroke: c.ink, strokeWidth: TRACO, strokeLinejoin: "round" } as const;
  return (
    <Decorativo>
      <Svg
        width={(altura * SILHUETA_VIEWBOX.largura) / SILHUETA_VIEWBOX.altura}
        height={altura}
        viewBox={`0 0 ${SILHUETA_VIEWBOX.largura} ${SILHUETA_VIEWBOX.altura}`}
      >
        <Rect
          x={cx - m.quadril / 2}
          y={quadrilY - 2}
          width={pernaW}
          height={chao - quadrilY + 2}
          rx={2}
          fill={c.paper}
          {...forma}
        />
        <Rect
          x={cx + m.quadril / 2 - pernaW}
          y={quadrilY - 2}
          width={pernaW}
          height={chao - quadrilY + 2}
          rx={2}
          fill={c.paper}
          {...forma}
        />
        <Line
          x1={cx - m.ombros / 2}
          y1={topoTronco + 3}
          x2={cx - m.ombros / 2 - 4}
          y2={cinturaY + 4}
          stroke={c.ink}
          strokeWidth={m.braco}
          strokeLinecap="round"
        />
        <Line
          x1={cx + m.ombros / 2}
          y1={topoTronco + 3}
          x2={cx + m.ombros / 2 + 4}
          y2={cinturaY + 4}
          stroke={c.ink}
          strokeWidth={m.braco}
          strokeLinecap="round"
        />
        <Polygon points={tronco} fill={c.paper} {...forma} />
        <Circle cx={cx} cy={12} r={7.5} fill={c.paper} {...forma} />
      </Svg>
    </Decorativo>
  );
}

type ComposicaoProps = {
  sexo: SexoCalculo;
  tipo: number | null;
  onTipo(tipo: number | null): void;
  /** Texto do campo "sei meu percentual de gordura". */
  gordura: string;
  onGordura(texto: string): void;
  erroGordura?: string | undefined;
  /** A silhueta foi desmarcada porque o sexo mudou: avisa na tela. */
  silhuetaDesmarcada?: boolean | undefined;
  disabled?: boolean | undefined;
};

/**
 * Composição corporal (opcional): 6 silhuetas com a faixa de gordura de cada uma (as faixas variam
 * com o sexo; "prefiro não dizer" usa figuras neutras), "NÃO SEI" (segue o cálculo por peso e
 * altura) e o campo de percentual, que vale mais que a figura. Sem rótulos de corpo, sem cor de
 * alerta: só figuras e números.
 */
export function ComposicaoCorporal({
  sexo,
  tipo,
  onTipo,
  gordura,
  onGordura,
  erroGordura,
  silhuetaDesmarcada,
  disabled,
}: ComposicaoProps) {
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.titulo}>
        Composição corporal (opcional)
      </Text>
      <Nota texto={TEXTO_POR_QUE_COMPOSICAO} />
      {silhuetaDesmarcada ? <Nota texto={TEXTO_SEXO_TROCADO} /> : null}
      <View accessibilityRole="radiogroup" accessibilityLabel="Silhueta" style={styles.grade}>
        {TIPOS_CORPO.map((t) => {
          const marcado = tipo === t;
          return (
            <Pressable
              key={t}
              accessibilityRole="radio"
              accessibilityLabel={`Silhueta ${t}`}
              accessibilityHint={`Gordura corporal estimada de ${rotuloFaixa(t, sexo)}`}
              accessibilityState={{ checked: marcado, disabled: !!disabled }}
              disabled={disabled}
              onPress={() => onTipo(t)}
              style={[styles.celula, marcado && styles.celulaMarcada]}
            >
              <SilhuetaCorpo tipo={t} sexo={sexo} />
              <Text style={styles.faixa}>{rotuloFaixa(t, sexo)}</Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel="Não sei"
          accessibilityState={{ checked: tipo == null, disabled: !!disabled }}
          disabled={disabled}
          onPress={() => onTipo(null)}
          style={[styles.naoSei, tipo == null && styles.celulaMarcada]}
        >
          <View style={[styles.radio, tipo == null && styles.radioMarcado]} />
          <Text style={styles.naoSeiText}>Não sei / pular</Text>
        </Pressable>
      </View>
      <Field
        label="Sei meu percentual de gordura (%)"
        value={gordura}
        onChangeText={onGordura}
        error={erroGordura}
        keyboardType="decimal-pad"
        placeholder="Ex.: 18"
        editable={!disabled}
      />
      <Nota texto={TEXTO_PRIORIDADE_GORDURA} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  titulo: { ...textStyles.label, fontSize: 15, color: c.ink },
  grade: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  celula: {
    width: "31.5%",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    borderRadius: theme.radius,
    backgroundColor: c.paper,
  },
  celulaMarcada: { backgroundColor: c.accent },
  faixa: { ...textStyles.line, fontSize: 12, color: c.ink },
  naoSei: {
    width: "100%",
    minHeight: theme.touch,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: theme.space.row,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    borderRadius: theme.radius,
    backgroundColor: c.paper,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    backgroundColor: c.paper,
  },
  radioMarcado: { backgroundColor: c.ink },
  naoSeiText: { ...textStyles.mealTitle, color: c.ink },
});
