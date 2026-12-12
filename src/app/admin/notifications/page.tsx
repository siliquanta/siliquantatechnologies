import {admin} from '../../../lib/admin';import {redirect} from 'next/navigation';import NotificationInbox from '../../../components/lms/notification-inbox';import {PageHeading} from '../../../components/admin/ui';
export const dynamic='force-dynamic';
export default async function Page(){if(!await admin())redirect('/admin');return <><PageHeading title="Notifications" description="Review operational updates and email delivery."/><NotificationInbox role="admin"/></>}
