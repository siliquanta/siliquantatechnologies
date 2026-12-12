import '../portal-design.css';
import '../portal-loading.css';
import PortalTheme from '../../components/lms/portal-theme';import '../student.css';import '../lms-delivery.css';
export const metadata={title:'Student portal',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default function Layout({children}:{children:React.ReactNode}){return <PortalTheme>{children}</PortalTheme>}