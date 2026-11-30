import Link from "next/link";
import type { SitePage } from "@/lib/content";

type Card = { title: string; href: string; image?: {src:string;alt:string}|null; price?: string; summary?: string };
type Section = { eyebrow?:string; title?:string; description?:string; image?:{src:string;alt:string}|null; images?:{src:string;alt:string}[]; cards?:Card[] };
type Page = {type:string;path:string;title:string;description:string;heading:string;hero?:Section;sections?:Section[];cards?:Card[];images?:{src:string;alt:string}[];image?:{src:string;alt:string};price?:string;body?:string;date?:string;brand?:string;sku?:string};

function PageHero({title, eyebrow, description}: {title:string;eyebrow?:string;description?:string}) {
 return <div className="page-hero"><div className="container"><p className="eyebrow">{eyebrow || "ROG BIKES // PRO-SPEC"}</p><h1>{title}</h1>{description && <p>{description}</p>}</div></div>;
}
function ProductCard({item}: {item:Card}) { return <Link href={item.href || "#"} className="product-card">{item.image && <img src={item.image.src} alt={item.image.alt || item.title} loading="lazy"/>}<div className="card-copy"><span className="eyebrow">SẴN HÀNG TẠI ROG BIKES</span><h3>{item.title}</h3>{item.price && <strong>{item.price}</strong>}</div></Link>; }
function ArticleCard({item}: {item:Card}) { return <Link href={item.href || "#"} className="article-card">{item.image && <img src={item.image.src} alt={item.image.alt || item.title} loading="lazy"/>}<div className="card-copy"><span className="eyebrow">KIẾN THỨC ĐẠP XE</span><h3>{item.title}</h3>{item.summary && <p>{item.summary}</p>}<span className="read-more">ĐỌC TIẾP ↗</span></div></Link>; }
function Cards({items, article=false}:{items:Card[];article?:boolean}) { return <div className="cards-grid">{items.map((item,i)=>article?<ArticleCard key={`${item.href}-${i}`} item={item}/>:<ProductCard key={`${item.href}-${i}`} item={item}/>)}</div>; }
function DataSections({sections}:{sections:Section[]}) { return <>{sections.filter(s=>s.title||s.description||s.cards?.length||s.image).map((s,i)=><section className="content-section container" key={`${s.title}-${i}`}>
  <div className="section-heading"><p className="eyebrow">{s.eyebrow}</p>{s.title&&<h2>{s.title}</h2>}{s.description&&<p>{s.description}</p>}</div>
  {s.image&&<img className="section-image" src={s.image.src} alt={s.image.alt||s.title||""} loading="lazy"/>}
  {s.cards&&s.cards.length>0&&<Cards items={s.cards}/>}
  {s.images&&s.images.length>1&&<div className="image-strip">{s.images.slice(1).map((im,j)=><img key={j} src={im.src} alt={im.alt} loading="lazy"/>)}</div>}
 </section>)}</>; }

export default function Content({page}:{page:SitePage}) {
 const p=page as unknown as Page;
 if(p.type==='home') return <>
   <section className="home-hero" style={p.sections?.[0]?.image?{backgroundImage:`linear-gradient(90deg,rgba(10,14,20,.76),rgba(10,14,20,.05)),url("${p.sections[0].image.src}")`}:undefined}><div className="container hero-copy"><p className="eyebrow">{p.sections?.[0]?.eyebrow||"DÒNG XE HIỆU SUẤT CAO"}</p><h1>{p.heading}</h1><p>{p.sections?.[0]?.description||p.description}</p><Link className="button" href="/products/giant-tcr-advanced-2-pro-compact-2026">XEM CHI TIẾT SẢN PHẨM</Link></div></section>
   <DataSections sections={(p.sections||[]).slice(1)}/>
 </>;
 if(p.type==='collection') return <><PageHero title={p.heading} eyebrow={p.hero?.eyebrow} description={p.hero?.description}/><main className="container listing"><p className="eyebrow">{p.cards?.length||0} SẢN PHẨM SẴN CÓ</p><Cards items={p.cards||[]}/></main></>;
 if(p.type==='blog') return <><PageHero title={p.heading} eyebrow={p.hero?.eyebrow} description={p.hero?.description}/><main className="container listing"><Cards items={p.cards||[]} article/></main></>;
 if(p.type==='article') return <><PageHero title={p.heading} eyebrow="KIẾN THỨC ĐẠP XE"/><article className="container rich-page"><p className="eyebrow">ROG BIKES EDITORIAL · {p.date}</p>{p.image&&<img className="article-cover" src={p.image.src} alt={p.image.alt||p.heading}/>}<div className="rich-body" dangerouslySetInnerHTML={{__html:p.body||""}}/></article>{p.cards?.length? <section className="container content-section"><h2>Tài liệu kỹ thuật liên quan</h2><Cards items={p.cards} article/></section>:null}</>;
 if(p.type==='product') return <><PageHero title={p.heading} eyebrow="XE ĐẠP // ROG BIKES"/><main className="container product-detail"><div className="product-gallery">{(p.images||[]).map((im,i)=><img key={i} src={im.src} alt={im.alt||p.heading}/>)}</div><div className="product-info"><p className="eyebrow">{p.brand||"ROG BIKES"} · SẴN HÀNG TẠI CỬA HÀNG</p><h1>{p.heading}</h1><p className="product-price">{p.price||"Liên hệ"}</p><p>Kiểm tra và cân chỉnh trước khi giao. Tư vấn cấu hình và kích thước tại cửa hàng Rog Bikes.</p><Link className="button" href="/pages/lien-he">LIÊN HỆ TƯ VẤN</Link><p className="eyebrow">MÃ SẢN PHẨM {p.sku}</p></div></main>{p.body&&<article className="container rich-page"><h2>Mô tả sản phẩm</h2><div className="rich-body" dangerouslySetInnerHTML={{__html:p.body}}/></article>}<DataSections sections={p.sections||[]}/></>;
 return <><PageHero title={p.heading} description={p.description}/>{p.type==='page'&&p.path.endsWith('/lien-he')&&<section className="container contact-layout"><div><p className="eyebrow">TRUNG TÂM HỖ TRỢ & LIÊN HỆ</p><h2>Để lại tin nhắn cho chúng tôi</h2><p>Đội ngũ tư vấn xe đua và kỹ thuật viên bảo dưỡng luôn sẵn sàng hỗ trợ.</p><p>Hotline: <a href="tel:0859571638">0859.571.638</a></p><p>Email: nad.duyna@gmail.com</p></div><form className="contact-form"><label>Họ và tên<input required name="name"/></label><label>Địa chỉ email<input type="email" required name="email"/></label><label>Số điện thoại<input name="phone"/></label><label>Nhu cầu hỗ trợ<textarea name="message" rows={5}/></label><button className="button">GỬI TIN NHẮN</button></form></section>}<DataSections sections={p.sections||[]}/></>;
}
