import 'dotenv/config';

export default {
  expo: {
    name: "smartclass",
    slug: "smartclass",
    scheme: "smartclass",   // 👈 clave para deep linking
    version: "1.0.0",
    android: {
      package: "com.petrosky.smartclass"
    },
    extra: {
      firebaseApiKey: process.env.FIREBASE_API_KEY,
      firebaseAuthDomain: process.env.FIREBASE_AUTH_DOMAIN,
      firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
      firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET,
      firebaseMessagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
      firebaseAppId: process.env.FIREBASE_APP_ID,
      aiProxyUrl: process.env.EXPO_PUBLIC_AI_PROXY_URL,
      aiClientToken: process.env.EXPO_PUBLIC_AI_CLIENT_TOKEN,
      timezone: process.env.EXPO_PUBLIC_TZ || "America/Bogota",
      eas: {
        projectId: "582e96b2-e740-4993-b2fc-ea60b98500cf",
      },
    },
  },
};

