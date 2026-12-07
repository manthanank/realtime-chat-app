import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://realtime-chat-app-project-81fl.netlify.app/sitemap.xml",
  };
}

