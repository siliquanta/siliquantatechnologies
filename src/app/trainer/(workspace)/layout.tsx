import {cookies} from 'next/headers';
import {trainerPageAccess} from '../../../lib/trainer-access';
import TrainerWorkspace from '../../../components/trainer/workspace';
export default async function Layout({children}:{children:React.ReactNode}){
 if(!(await cookies()).getAll().some(c=>/^__session(?:_|$)/.test(c.name)&&c.value))return children;
 const t=await trainerPageAccess();return t?<TrainerWorkspace email={t.email} batches={t.batches}>{children}</TrainerWorkspace>:children;
}
