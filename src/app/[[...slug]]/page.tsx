import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import index from "@/data/index.json";

type Page = { path: string; title: string; description: string; bodyClass: string; html: string };
type Props = { params: Promise<{ slug?: string[] }> };

const routes = index as Record<string, string>;
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(routes).map((p) => ({ slug: p === "/" ? [] : p.slice(1).split("/") }));
}

async function load({ params }: Props): Promise<Page> {
  const { slug = [] } = await params;
  const key = "/" + slug.map((s) => decodeURIComponent(s)).join("/");
  const file = routes[key];
  if (!file) notFound();
  return JSON.parse(await readFile(path.join(process.cwd(), "src/data/pages", file), "utf8"));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await load(props);
  return { title: page.title, description: page.description };
}

export default async function CatchAll(props: Props) {
  const page = await load(props);
  // Original theme markup + inline scripts; every link is a plain <a>, so each page is a full load and its scripts run.
  const html = `<script>document.body.className=${JSON.stringify(page.bodyClass)}</script>${page.html}`;
  return <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
