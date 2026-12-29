// Modules natifs absents de Jest : leurs versions simulées fournies par les paquets eux-mêmes.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
// Les animations : de simples vues, immobiles (la version simulée du paquet ne connaît pas les animations CSS).
jest.mock("react-native-reanimated", () => {
  const { Text, View } = require("react-native");
  return { __esModule: true, default: { View, Text } };
});
