import { render, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { OptionList, SegmentedRow } from "../src/ui/choice";
import { MEAL_OPTIONS } from "../src/ui/format";
import { theme } from "../src/ui/theme";

describe("SegmentedRow", () => {
  it("expõe o chip escolhido como checked (rádio), não como selected", async () => {
    await render(
      <SegmentedRow label="Refeição" options={MEAL_OPTIONS} value="almoco" onChange={() => {}} />,
    );

    expect(screen.getByRole("radio", { name: "Almoço", checked: true })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Jantar", checked: false })).toBeOnTheScreen();
  });
});

describe("OptionList", () => {
  const OPCOES = [
    { value: "a", label: "Opção A", descricao: "Explicação da A." },
    { value: "b", label: "Opção B", descricao: "Explicação da B." },
  ] as const;

  it("radiogroup com rádios (nome = rótulo, dica = explicação); marcada em accent", async () => {
    await render(<OptionList label="Grupo" options={OPCOES} value="b" onChange={() => {}} />);

    expect(screen.getByLabelText("Grupo").props.accessibilityRole).toBe("radiogroup");
    const b = screen.getByRole("radio", { name: "Opção B", checked: true });
    expect(b.props.accessibilityHint).toBe("Explicação da B.");
    expect(StyleSheet.flatten(b.props.style).backgroundColor).toBe(theme.color.accent);
    expect(screen.getByRole("radio", { name: "Opção A", checked: false })).toBeOnTheScreen();
    expect(screen.getByText("Explicação da A.")).toBeOnTheScreen();
  });

  it("tocar chama onChange com o valor; desabilitada não chama", async () => {
    const onChange = jest.fn();
    const { rerender } = await render(
      <OptionList label="Grupo" options={OPCOES} value={null} onChange={onChange} />,
    );
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Opção A" }));
    expect(onChange).toHaveBeenCalledWith("a");

    onChange.mockClear();
    await rerender(
      <OptionList label="Grupo" options={OPCOES} value={null} onChange={onChange} disabled />,
    );
    await user.press(screen.getByRole("radio", { name: "Opção B" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
