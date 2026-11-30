# RideMate mobile app

This is an Expo/React Native foundation for Android and iOS. It deliberately uses `expo-secure-store` rather than browser storage for authentication tokens.

## Run locally

1. Install Node 22 and the Expo Go app on an Android/iPhone for device testing.
2. Copy `.env.example` to `.env`.
3. Set `EXPO_PUBLIC_API_BASE_URL` to a reachable HTTPS API URL. A physical phone cannot use `localhost`; use a deployed staging URL or your computer's LAN URL for Android testing.
4. Run `npm install`, then `npx expo install --fix` to align every Expo package to the installed SDK, and finally `npx expo start` in this directory.
5. Scan the QR code with Expo Go, or use `npm run android`/`npm run ios` when native tooling is installed.

## Push notifications

1. Create an Expo account and an EAS project, then put its ID in `EXPO_PUBLIC_EAS_PROJECT_ID`.
2. Create a Firebase project and upload the Android FCM credentials through EAS.
3. For iOS, add an Apple Developer account and APNs key in EAS.
4. Set `EXPO_PUSH_ENABLED=true` on the API after a test device successfully registers a token.

Never commit `.env`, EAS credentials, Android signing keys, Apple certificates, API keys, or production URLs containing secrets.
