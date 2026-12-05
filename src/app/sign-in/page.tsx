import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { localReturnPath } from "@/lib/auth/browser";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
  const returnTo = localReturnPath(typeof callbackUrl === "string" ? callbackUrl : undefined);
  if ((await auth())?.authIdentity) redirect(returnTo);

  return (
    <main className="container">
      <section className="hero">
        <h1>Sign in to IMAP MCP</h1>
        {error && <p role="alert">Sign-in failed. Try again or contact your administrator.</p>}
        <form action={async () => {
          "use server";
          await signIn("zitadel", { redirectTo: returnTo });
        }}>
          <button type="submit" className="btn btn-primary">Continue with ZITADEL</button>
        </form>
      </section>
    </main>
  );
}
