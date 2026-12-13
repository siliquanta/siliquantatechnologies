import WebVitals from '../../components/web-vitals';
import PublicMotion from '../../components/public-motion';
import '../public-motion.css';
import '../marketing.css';
import {supportTel,supportPhoneDisplay,supportEmail,supportMailto} from '../../lib/contact';
import '../whatsapp-contact.css';import WhatsAppContact from '../../components/whatsapp-contact';
import '../welcome-offer.css';import WelcomeOffer from '../../components/welcome-offer';
import AnalyticsConsent from '../../components/analytics-consent';
import Link from 'next/link';
import Image from 'next/image';
import {Instagram,Facebook,Mail,Phone,ArrowUpRight,ShieldCheck} from 'lucide-react';
import PublicNav from '../../components/public-nav';
import {getCourses} from '../../lib/catalog';
const links=[['Home','/'],['Courses','/courses'],['Curriculum','/curriculum'],['Admissions','/admissions'],['About','/about'],['Blogs','/blogs'],['Free sessions','/events'],['Contact','/contact'],['Student login','/student/register']];
export default async function PublicLayout({children}:{children:React.ReactNode}){const courses=await getCourses().catch(()=>[]);return <><a className="skip" href="#main">Skip to content</a><PublicNav/><main id="main">{children}</main><PublicMotion/><footer className="footer"><div className="wrap footergrid"><div><Link className="brand sq-official-brand" href="/" aria-label="Siliquanta Technologies home"><Image src="/brand/SiliQuanta_3x1_4K.png" alt="" width={174} height={58} sizes="174px"/></Link><p className="footer-tag">Turn logic into design.</p><p>Structured online education in VLSI and semiconductor design.</p></div><div><h3>Explore</h3>{links.slice(1).map(([name,href])=><Link key={href} href={href}>{name}</Link>)}</div><div><h3>Training programs</h3>{courses.map(c=><Link key={c.slug} href={'/courses/'+c.slug}>{c.title}</Link>)}</div><div><h3>Get in touch</h3><a href={supportTel}><Phone size={16}/> {supportPhoneDisplay}</a><a href={supportMailto}><Mail size={16}/> {supportEmail}</a><Link className="footer-cta" href="/admissions">Admission enquiry <ArrowUpRight size={15}/></Link><div className="social"><a aria-label="Instagram" href="https://www.instagram.com/siliquanta/"><Instagram/></a><a aria-label="Facebook" href="https://www.facebook.com/profile.php?id=61597506593863"><Facebook/></a></div></div></div><div className="wrap legal">© {new Date().getFullYear()} Siliquanta Technologies <div className="footer-legal-actions"><Link href="/privacy">Privacy policy</Link><Link className="footer-admin-link" href="/admin" prefetch={false}><ShieldCheck size={16} aria-hidden="true"/> Admin Portal <ArrowUpRight size={14} aria-hidden="true"/></Link></div></div></footer><AnalyticsConsent/><WebVitals/><WhatsAppContact/>{process.env.NEXT_PUBLIC_DESIGN_PREVIEW!=='1'&&<WelcomeOffer courses={courses.map(c=>({slug:c.slug,title:c.title}))}/>}</>}
