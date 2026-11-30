import Link from "next/link";
import { MapPin, Phone, Mail } from "lucide-react";

export default function Footer() {
  return <footer className="site-footer"><div className="container footer-grid">
    <div><p className="eyebrow">ROG BIKES // PRO-SPEC</p><p>Hệ sinh thái xe đạp thể thao và xưởng kỹ thuật chuẩn hóa phục vụ cộng đồng đạp xe chuyên nghiệp tại Việt Nam.</p><p><MapPin/> Showroom TP.HCM & Hà Nội</p><p><Phone/> <a href="tel:0859571638">0859.571.638</a></p><p><Mail/> <a href="mailto:nad.duyna@gmail.com">nad.duyna@gmail.com</a></p></div>
    <div><h3>Sản phẩm & dịch vụ</h3><Link href="/collections/all">Tất cả sản phẩm</Link><Link href="/pages/dich-vu-xuong">Dịch vụ xưởng</Link><Link href="/pages/he-thong-cua-hang">Hệ thống cửa hàng</Link><Link href="/pages/huong-dan-chon-kich-thuoc">Hướng dẫn chọn size</Link></div>
    <div><h3>Thông tin</h3><Link href="/pages/about-us">Câu chuyện Rog Bikes</Link><Link href="/blogs/news">Kiến thức đạp xe</Link><Link href="/pages/lien-he">Liên hệ</Link><Link href="/pages/cau-hoi-thuong-gap">Câu hỏi thường gặp</Link></div>
    </div><div className="footer-bottom"><span>© Rog Bikes</span><span>Design & development by <a href="https://nadtech.app/" target="_blank" rel="noreferrer">NAD</a></span></div></footer>;
}
