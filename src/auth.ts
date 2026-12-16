import { createRemoteJWKSet, jwtVerify } from "jose";
export type AccessConfig = { ACCESS_ISSUER?: string; ACCESS_AUD?: string; GMAIL_ALLOWLIST?: string; RESULTS_OPERATOR_ALLOWLIST?: string };
const sets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export async function authenticate(request: Request, env: AccessConfig): Promise<string | null> {
  const issuer = env.ACCESS_ISSUER?.replace(/\/$/, "");
  const aud = env.ACCESS_AUD;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const allowlist = (env.GMAIL_ALLOWLIST ?? "").split(/[;,\s]+/).map(e=>e.toLowerCase()).filter(Boolean);
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !aud || !token || !allowlist.length) return null;
  try {
    let keys = sets.get(issuer);
    if (!keys) { keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs")); sets.set(issuer, keys); }
    const { payload } = await jwtVerify(token, keys, { issuer, audience: aud, algorithms: ["RS256"], requiredClaims: ["exp", "iat", "email"] });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    return allowlist.includes(email) ? email : null;
  } catch { return null; }
}

export function resultsOperator(email:string,env:AccessConfig):boolean {
 return (env.RESULTS_OPERATOR_ALLOWLIST??"").split(/[;,\s]+/).map(x=>x.toLowerCase()).includes(email.toLowerCase());
}
