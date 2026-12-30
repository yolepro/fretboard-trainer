// Réglages, tout en bas : les sons enregistrés par d'autres sont crédités (la licence CC BY le demande).
import { CREDITS } from "./credits";
import { hasEnglish } from "./i18n";

test("la guitare, la basse et la batterie sont créditées : auteur, licence, sons modifiés, lien vers la licence", () => {
  const guitar = CREDITS.find((c) => c.id === "guitar")!;
  expect(guitar.text).toMatch(/tonejs-instruments.*Brosowsky.*University of Iowa.*CC BY 3\.0.*modifiés/);
  expect(guitar.licence).toBe("https://creativecommons.org/licenses/by/3.0/");
  const bass = CREDITS.find((c) => c.id === "bass")!;
  expect(bass.text).toMatch(/Karoryfer.*tonejs-instruments.*Brosowsky.*CC BY 3\.0.*modifiés/);
  expect(bass.licence).toBe("https://creativecommons.org/licenses/by/3.0/");
  const drums = CREDITS.find((c) => c.id === "drums")!;
  expect(drums.text).toMatch(/DRS Kit.*DrumGizmo.*CC BY 4\.0.*modifiés/);
  expect(drums.licence).toBe("https://creativecommons.org/licenses/by/4.0/");
});

test("chaque crédit existe en anglais", () => {
  CREDITS.forEach((c) => expect([c.id, hasEnglish(c.text)]).toEqual([c.id, true]));
});
