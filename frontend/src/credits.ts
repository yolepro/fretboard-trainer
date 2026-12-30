/**
 * The recorded sounds made by others, credited at the bottom of Réglages (their CC BY licences ask for it: the author,
 * the licence and its link, and that the sounds were changed). Where they come from: assets/sounds/CREDITS.md.
 */
export type Credit = { id: string; text: string; licence: string };
export const CREDITS: Credit[] = [
  {
    id: "guitar",
    text: "Guitare : tonejs-instruments de N. Brosowsky (University of Iowa), licence CC BY 3.0, sons modifiés",
    licence: "https://creativecommons.org/licenses/by/3.0/",
  },
  {
    id: "bass",
    text: "Basse électrique : Karoryfer, tonejs-instruments de N. Brosowsky, licence CC BY 3.0, sons modifiés",
    licence: "https://creativecommons.org/licenses/by/3.0/",
  },
  {
    id: "drums",
    text: "Batterie : DRS Kit de DrumGizmo, licence CC BY 4.0, sons modifiés",
    licence: "https://creativecommons.org/licenses/by/4.0/",
  },
];
