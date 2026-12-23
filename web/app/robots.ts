import type { MetadataRoute } from "next";

/** Keeps crawlers out of filter combinations, which are endless and each cost a query. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: ["q", "estado", "camara", "tema", "partido"].flatMap((name) => [
        `/*?${name}=`,
        `/*&${name}=`,
      ]),
    },
  };
}
