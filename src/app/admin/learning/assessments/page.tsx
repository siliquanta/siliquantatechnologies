import AcademicPage from '../../../../components/academic/assessments';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{batch?:string;course?:string;kind?:string;page?:string;assignment?:string;assessment?:string}>}){return <AcademicPage searchParams={searchParams}/>}
