module.exports = {
  preset: '@react-native/jest-preset',
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/server/', '/TempApp/'],
  moduleNameMapper: {
    '\\.(ttf|otf)$': '<rootDir>/__mocks__/fontMock.js',
    '^react-native-camera-kit$': '<rootDir>/__mocks__/cameraKitMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|react-native-.*|@react-native(-community|-async-storage|-vector-icons)?|@react-navigation)/)',
  ],
};
