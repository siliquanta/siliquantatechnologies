import '../corporate.css';
import WebVitals from '../../components/web-vitals';
import PublicMotion from '../../components/public-motion';
import '../public-motion.css';
import '../marketing.css';
import {supportTel,supportPhoneDisplay} from '../../lib/contact';
import '../whatsapp-contact.css';import WhatsAppContact from '../../components/whatsapp-contact';
import '../welcome-offer.css';import WelcomeOffer from '../../components/welcome-offer';
import AnalyticsConsent from '../../components/analytics-consent';
import Link from 'next/link';
import Image from 'next/image';
import {Instagram,Facebook,Mail,Phone,ArrowUpRight} from 'lucide-react';
import PublicNav from '../../components/public-nav';
const links=[['Home','/'],['Courses','/courses'],['Curriculum','/curriculum'],['Admissions','/admissions'],['About','/about'],['Blogs','/blogs'],['Free sessions','/events'],['Contact','/contact'],['Student login','/student']];
export default function PublicLayout({children}:{children:React.ReactNode}){return <div className="sq-public"><a className="skip" href="#main">Skip to content</a><PublicNav/><main id="main">{children}</main><PublicMotion/><footer className="footer"><div className="wrap footergrid"><div><Link className="brand brand-wordmark" href="/" aria-label="Siliquanta Technologies home"><Image src="/brand/siliquanta-wordmark.webp" alt="" width={194} height={47}/></Link><p className="footer-tag">Turn logic into design.</p><p>Structured online education in VLSI and semiconductor design.</p></div><div><h3>Explore</h3>{links.slice(1).map(([name,href])=><Link key={href} href={href}>{name}</Link>)}</div><div><h3>Training programs</h3><Link href="/courses/physical-design">VLSI Physical Design</Link><Link href="/courses/analog-layout">Analog & Custom IC Layout</Link><Link href="/courses/design-verification">Design Verification</Link></div><div><h3>Get in touch</h3><a href={supportTel}><Phone size={16}/> {supportPhoneDisplay}</a><a href="mailto:siliquanta@gmail.com"><Mail size={16}/> siliquanta@gmail.com</a><Link className="footer-cta" href="/admissions">Admission enquiry <ArrowUpRight size={15}/></Link><div className="social"><a aria-label="Instagram" href="https://www.instagram.com/siliquanta/"><Instagram/></a><a aria-label="Facebook" href="https://www.facebook.com/profile.php?id=61597506593863"><Facebook/></a></div></div></div><div className="wrap legal">© {new Date().getFullYear()} Siliquanta Technologies <Link href="/privacy">Privacy policy</Link></div></footer><AnalyticsConsent/><WebVitals/><WhatsAppContact/>{process.env.NEXT_PUBLIC_DESIGN_PREVIEW!=='1'&&<WelcomeOffer/>}</div>}
