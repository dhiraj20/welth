/* eslint-disable @typescript-eslint/no-var-requires */
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock"),
);