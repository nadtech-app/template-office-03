import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Content from "@/components/sites/rog/Content";
import { allPages, getPage } from "@/lib/content";
type Props={params:Promise<{slug:string[]}>};
export const dynamicParams=false;
export function generateStaticParams(){return allPages.filter(p=>p.type==='article'||(p.type==='blog'&&p.path!=='/blogs/news')).map(p=>({slug:p.path.replace('/blogs/news/','').split('/')}));}
async function pageFor({params}:Props){const {slug}=await params;const p=getPage('/blogs/news/'+slug.map(decodeURIComponent).join('/'));if(!p)notFound();return p;}
export async function generateMetadata(props:Props):Promise<Metadata>{const p=await pageFor(props);return {title:p.title,description:p.description};}
export default async function Page(props:Props){return <Content page={await pageFor(props)}/>;}
