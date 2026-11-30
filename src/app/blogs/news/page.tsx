import type { Metadata } from "next";
import Content from "@/components/sites/rog/Content";
import { getPage } from "@/lib/content";
export const metadata:Metadata={title:"Kiến thức đạp xe",description:"Hướng dẫn kỹ thuật, chọn xe và bảo dưỡng từ Rog Bikes."};
export default function Page(){return <Content page={getPage('/blogs/news')!}/>;}
