/**
 * The recorded sounds made by others, credited at the bottom of Réglages (the CC BY licences ask for it: the author,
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
    id: "drums",
    text: "Batterie : DRS Kit de DrumGizmo, licence CC BY 4.0, sons modifiés",
    licence: "https://creativecommons.org/licenses/by/4.0/",
  },
  {
    id: "band",
    text: "Contrebasse et guitare jazz : Karoryfer (Meatbass, Black And Green Guitars) ; batterie jazz : Virtuosity Drums ; guitare classique : FreePats ; domaine public (CC0), sons modifiés",
    licence: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    id: "solos",
    text: "Musique des Défis : saxophone Weresax de Karoryfer (CC0) ; piano Splendid Grand Piano d’Akai (domaine public), sons modifiés",
    licence: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
];
