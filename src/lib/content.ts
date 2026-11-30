import pages from "@/data/pages.json";
import site from "@/data/site.json";

export type SitePage = (typeof pages)[keyof typeof pages];
export const allPages = Object.values(pages) as SitePage[];
export const getPage = (path: string) => (pages as Record<string, SitePage>)[path];
export const siteData = site;
export const routePath = (path: string) => path || "/";

export const formatPrice = (price: string) => price || "Liên hệ";

