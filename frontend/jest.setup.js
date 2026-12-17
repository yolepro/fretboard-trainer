// Modules natifs absents de Jest : leurs versions simulées fournies par les paquets eux-mêmes.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
