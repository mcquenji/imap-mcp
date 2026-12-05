import NextAuth from "next-auth";
import Zitadel from "next-auth/providers/zitadel";

declare module "next-auth" {
  interface Session {
    authIdentity?: string;
  }
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  providers: [
    Zitadel({
      checks: ["pkce", "state", "nonce"],
      client: { token_endpoint_auth_method: "client_secret_basic" },
    }),
  ],
  pages: { signIn: "/sign-in" },
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, account, profile }) {
      if (!account) return token;

      const issuer = process.env.AUTH_ZITADEL_ISSUER;
      if (!issuer || !profile?.sub) return null;

      token.sub = `zitadel:${JSON.stringify([issuer, profile.sub])}`;
      return token;
    },
    session({ session, token }) {
      session.authIdentity = token.sub;
      return session;
    },
  },
});
