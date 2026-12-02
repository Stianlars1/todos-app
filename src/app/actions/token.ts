// Kept as a re-export to avoid breaking existing imports. New code should
// import from "@/utils/token" directly — that module is edge-safe and owns
// the canonical isTokenExpired semantics (5-minute refresh buffer).
export { isTokenExpired, getTokenExpiryTimeInSeconds } from "@/utils/token";
