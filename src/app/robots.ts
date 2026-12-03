import type { MetadataRoute } from "next";

// The app sits behind sign-in, and preview deployments must not be indexed.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
