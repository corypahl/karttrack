import { createRemoteJWKSet, jwtVerify } from "jose";
export type AccessConfig = { ACCESS_ISSUER?: string; ACCESS_AUD?: string; ADMIN_ALLOWLIST?: string };
const sets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const deny=(reason:string):null=>{
  // Log only a fixed reason code, never credentials, token contents or email addresses.
  console.warn("KartTrack auth denied: "+reason);
  return null;
};
export async function authenticate(request: Request, env: AccessConfig): Promise<string | null> {
  const issuer = env.ACCESS_ISSUER?.trim().replace(/\/$/, "");
  const aud = env.ACCESS_AUD?.trim();
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const allowlist = (env.ADMIN_ALLOWLIST ?? "").split(/[;,\s]+/).map(e=>e.toLowerCase()).filter(Boolean);
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) return deny("issuer_missing_or_invalid");
  if (!aud) return deny("audience_missing");
  if (!allowlist.length) return deny("allowlist_empty");
  if (!token) return deny("access_token_missing");
  try {
    let keys = sets.get(issuer);
    if (!keys) { keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs")); sets.set(issuer, keys); }
    const { payload } = await jwtVerify(token, keys, { issuer, audience: aud, algorithms: ["RS256"], requiredClaims: ["exp", "iat", "email"] });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    return allowlist.includes(email) ? email : deny("email_not_allowlisted");
  } catch (error) {
    const code=typeof error==="object"&&error!==null&&"code" in error?error.code:null;
    const claim=typeof error==="object"&&error!==null&&"claim" in error?error.claim:null;
    if(code==="ERR_JWT_CLAIM_VALIDATION_FAILED"){
      if(claim==="aud")return deny("audience_mismatch");
      if(claim==="iss")return deny("issuer_mismatch");
      return deny("required_claim_invalid");
    }
    if(code==="ERR_JWT_EXPIRED")return deny("token_expired");
    if(code==="ERR_JWKS_TIMEOUT"||code==="ERR_JWKS_NO_MATCHING_KEY"||code==="ERR_JWKS_INVALID")return deny("signing_key_unavailable");
    return deny("jwt_verification_failed");
  }
}
