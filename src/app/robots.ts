import type { MetadataRoute } from "next";
import { getCanonicalBaseUrl } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getCanonicalBaseUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/devenir-partenaire", "/conditions-utilisation", "/login", "/register"],
        disallow: [
          "/dashboard",
          "/tableau-de-bord",
          "/commandes",
          "/partenaires",
          "/produits",
          "/finance",
          "/parametres",
          "/confirmation",
          "/confirmation-service",
          "/api/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
