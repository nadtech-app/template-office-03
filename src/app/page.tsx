import Content from "@/components/sites/rog/Content";
import { getPage } from "@/lib/content";
export default function Home() { return <Content page={getPage("/")!}/>; }
