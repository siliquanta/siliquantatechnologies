import StudentWorkspace from '../../../components/student/workspace';
import { studentPageAccess } from '../../../lib/student-access';

// The shell is shared across student sections, not remounted for every tab.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const access = await studentPageAccess();
  if (!access) return children;
  return <StudentWorkspace email={access.email} enrollmentIds={access.enrollments.map(e => e.id)} batchTitles={Object.fromEntries(access.enrollments.map(e=>[e.id,e.batchTitle]))}>{children}</StudentWorkspace>;
}
