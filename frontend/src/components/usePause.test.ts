import { act, renderHook } from "@testing-library/react-native";

import { usePause } from "@/src/components/usePause";

// La Pause des 6 écrans de lecture (Impro, Modes, Guides, Shells, Cadences, Harmonie).
describe("Pause", () => {
  const setup = async () => {
    const stop = jest.fn();
    const reset = jest.fn();
    const hook = await renderHook(() => usePause(stop, reset));
    return { stop, reset, hook };
  };

  test("Pause : le son s'arrête, l'écran reste où il est", async () => {
    const { stop, reset, hook } = await setup();
    await act(() => hook.result.current.pause());
    expect(stop).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
    expect(hook.result.current.paused).toBe(true);
  });

  test("Reprendre après une pause : sans décompte ; une lecture normale : avec décompte", async () => {
    const { hook } = await setup();
    let resumed = true;
    await act(() => void (resumed = hook.result.current.resume()));
    expect(resumed).toBe(false); // première lecture : décompte
    await act(() => hook.result.current.pause());
    await act(() => void (resumed = hook.result.current.resume()));
    expect(resumed).toBe(true); // on repart de l'accord, tout de suite
    expect(hook.result.current.paused).toBe(false);
  });

  test("Stop : le son s'arrête et on revient au début", async () => {
    const { stop, reset, hook } = await setup();
    await act(() => hook.result.current.pause());
    await act(() => hook.result.current.stopAll());
    expect(stop).toHaveBeenCalledTimes(2);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(hook.result.current.paused).toBe(false);
  });

  test("un réglage change ou on touche un accord : ce n'est plus une pause (la lecture suivante décompte)", async () => {
    const { hook } = await setup();
    await act(() => hook.result.current.pause());
    await act(() => hook.result.current.clear());
    let resumed = true;
    await act(() => void (resumed = hook.result.current.resume()));
    expect(resumed).toBe(false);
  });
});
