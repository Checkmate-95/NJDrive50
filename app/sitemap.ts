import type { MetadataRoute } from "next"

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = "https://www.njdrive50.com"

  return [
    { url: `${siteUrl}/` },
    { url: `${siteUrl}/practice-test` },
    { url: `${siteUrl}/pricing` },
    { url: `${siteUrl}/privacy` },
    { url: `${siteUrl}/terms` },
  ]
}
