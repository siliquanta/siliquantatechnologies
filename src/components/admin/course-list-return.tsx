'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft} from 'lucide-react';
import LinkPending from '../lms/link-pending';
import {courseListHref,wasImmediatelyAtCourseList} from '../../lib/course-history';

type Entry={index:number;url?:string|null};
export default function CourseListReturn(){
 const router=useRouter();
 return <Link className="aw-secondary" href={courseListHref} onNavigate={event=>{
  const navigation=(window as Window&{navigation?:{currentEntry?:Entry;entries():Entry[]}}).navigation;
  const index=navigation?.currentEntry?.index??-1;
  const previous=navigation?.entries().find(entry=>entry.index===index-1)?.url;
  if(index<1||!wasImmediatelyAtCourseList(previous??undefined,location.origin))return;
  event.preventDefault();
  router.back();
 }}><ArrowLeft size={16} aria-hidden="true"/> All courses<LinkPending/></Link>;
}
