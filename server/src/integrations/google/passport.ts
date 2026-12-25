import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { env } from "../../config/env";

if (env.googleClientId && env.googleClientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.googleClientId,
        clientSecret: env.googleClientSecret,
        callbackURL: env.googleRedirectUri,
      },
      async (accessToken, refreshToken, profile, done) => {
        (profile as any).accessToken = accessToken;
        (profile as any).refreshToken = refreshToken;
        return done(null, profile);
      }
    )
  );
} else {
  console.warn("[passport] Google OAuth is not configured (missing GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET).");
}

export default passport;
