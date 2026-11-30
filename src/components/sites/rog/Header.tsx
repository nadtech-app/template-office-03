"use client";

import Link from "next/link";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { useState } from "react";
import { siteData } from "@/lib/content";

export default function Header() {
  const [open, setOpen] = useState(false);
  return <header className="site-header">
    <div className="topbar"><div className="container topbar-inner"><span>PRO-SPEC</span><span>ƯU ĐÃI ĐẶC QUYỀN: TẶNG GÓI BIKE FITTING KHI MUA XE ĐUA CARBON</span><a href="tel:0859571638">HOTLINE: 0859.571.638</a></div></div>
    <div className="nav-wrap"><div className="container nav-inner">
      <button className="icon-button mobile-menu" aria-label={open ? "Đóng menu" : "Mở menu"} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      <Link href="/" className="brand"><img src={siteData.logo} alt="Rog Bikes" /></Link>
      <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Điều hướng chính">
        {siteData.menu.map((item, i) => <div className="nav-item" key={`${item.label}-${i}`}>
          <Link href={item.href}>{item.label}</Link>{item.children.length > 0 && <div className="nav-dropdown">{item.children.map((child, j) => <Link key={`${child.href}-${j}`} href={child.href}>{child.label}</Link>)}</div>}
        </div>)}
        <Link href="/blogs/news">Kiến thức</Link><Link href="/pages/about-us">Về Rog Bikes</Link>
      </nav>
      <div className="nav-actions"><Link href="/collections/all" aria-label="Tìm sản phẩm"><Search/></Link><Link href="/pages/yeu-thich-san-pham" aria-label="Sản phẩm yêu thích"><ShoppingBag/></Link></div>
    </div></div>
  </header>;
}
