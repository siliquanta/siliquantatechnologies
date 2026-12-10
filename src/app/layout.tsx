import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:{default:'Siliquanta Technologies | VLSI & Semiconductor Training',template:'%s | Siliquanta Technologies'},description:'Online VLSI training in Physical Design, Analog & Custom IC Layout Design and Design Verification.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}