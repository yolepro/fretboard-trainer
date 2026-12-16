import { fireEvent, render, screen } from "@testing-library/react-native";

import { Chip } from "@/src/components/Chip";

// Smoke test of the component side of the setup (jest-expo + React Native Testing Library).
describe("Chip", () => {
  test("affiche son libellé et réagit au toucher", async () => {
    const onPress = jest.fn();
    await render(<Chip label="Dorien" testID="mode-dorian" onPress={onPress} />);

    expect(screen.getByText("Dorien")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mode-dorian"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("affiche sa pastille quand on lui en donne une", async () => {
    await render(<Chip label="Valse" testID="groove-valse" badge="3/4" onPress={() => {}} />);
    expect(screen.getByTestId("groove-valse-badge")).toBeTruthy();
    expect(screen.getByText("3/4")).toBeTruthy();
  });
});
