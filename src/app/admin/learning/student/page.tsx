import AdminStudentRecord,{type AdminStudentRecordSearch} from './student-record';
export const dynamic='force-dynamic';
export default function Page({searchParams}:{searchParams:Promise<AdminStudentRecordSearch>}){
 return <AdminStudentRecord searchParams={searchParams} section="learning"/>;
}
