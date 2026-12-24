import { fireEvent, render, screen } from "@testing-library/react-native";

import { RotateHint, resetRotateHint } from "@/src/components/RotateHint";

const mockWin = { width: 390, height: 844, scale: 1, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ ...mockWin }) }));
const size = (width: number, height: number) => Object.assign(mockWin, { width, height });

describe("L’invitation à tourner le téléphone", () => {
  beforeEach(resetRotateHint);

  test("en portrait sur un téléphone ; ni en paysage, ni sur une tablette", async () => {
    size(390, 844);
    const { rerender } = await render(<RotateHint />);
    expect(screen.getByText("Tourne ton téléphone pour voir tout le manche.")).toBeTruthy();
    size(844, 390);
    await rerender(<RotateHint />);
    expect(screen.queryByTestId("rotate-hint")).toBeNull();
    size(820, 1180);
    await rerender(<RotateHint />);
    expect(screen.queryByTestId("rotate-hint")).toBeNull();
  });

  test("fermée, elle ne revient pas dans les autres écrans", async () => {
    size(390, 844);
    const first = await render(<RotateHint />);
    await fireEvent.press(screen.getByTestId("rotate-hint-close"));
    expect(screen.queryByTestId("rotate-hint")).toBeNull();
    await first.unmount();
    await render(<RotateHint />);
    expect(screen.queryByTestId("rotate-hint")).toBeNull();
  });
});
