// Capacitor configuration template for packaging FixHub into Android / iOS apps.
// Before running `npx cap sync`, deploy FixHub to a public HTTPS URL (e.g. Vercel)
// and set CAPACITOR_SERVER_URL in your environment or replace the url below.

const config = {
  appId: "id.fixhub.app",
  appName: "FixHub",
  webDir: "public",
  server: {
    url: process.env.CAPACITOR_SERVER_URL || "https://your-fixhub-domain.vercel.app/login",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
