import type {ReactNode} from 'react';
import Link from 'next/link';
import {chapters} from './chapters.mjs';
import Viewer from './viewer';
import styles from './story.module.css';

type Course={slug:string;title:string};
function Courses({courses}:{courses:Course[]}){
 return <div className={styles.pathways}>
  {courses.map(({slug,title})=><Link key={slug} href={'/courses/'+slug}>{title}</Link>)}
  <Link href="/enquiry" className={styles.enquiry}>Open Enquiry Form</Link>
 </div>;
}
function Poster({index,first=false}:{index:number;first?:boolean}){
 return <img className={styles.poster} src={'/art/mark1-perf/chapter-'+(index+1)+'.svg'} alt="" aria-hidden="true" width={800} height={540} loading={first?'eager':'lazy'}/>;
}
export default function SiliconJourney({children,courses}:{children:ReactNode;courses:Course[]}){
 return <section id="mark1-journey" className={'original-home-hero '+styles.story} aria-label="Mark 1: Original Journey Inside Silicon">
  <div className={styles.sticky} data-mark1-stage>
   <div className={styles.art}><Poster index={0} first/><Viewer/></div>
   <div className={styles.hero} data-mark1-hero>{children}</div>
   <div className={styles.captions}>
    {chapters.map((chapter,i)=><section key={chapter[1]} className={styles.caption} data-mark1-caption={i+1} aria-labelledby={'mark1-chapter-'+i}>
     <p className={styles.kicker}>{String(i+1).padStart(2,'0')} / {chapter[1]}</p>
     <h2 id={'mark1-chapter-'+i}>{chapter[2]}</h2><p>{chapter[3]}</p>
     {i===4?<Courses courses={courses}/>:<p className={styles.notToScale}>Concept illustration · Not to scale</p>}
    </section>)}
   </div>
   <p className={styles.guide} aria-hidden="true"><span>↓ Scroll to enter the chip</span><span data-mark1-counter>01 / 05</span></p>
   <div className={styles.progress} aria-hidden="true"><div/></div>
  </div>
  <div className={styles.fallback} aria-label="Journey Inside Silicon: still chapters">
   {chapters.map((ch,index)=><section className="wrap" key={ch[1]}>{index>0&&<Poster index={index}/>}
    <div><p className={styles.kicker}>{ch[1]}</p><h2>{index===0?'The processor package':ch[2]}</h2><p>{ch[3]}</p>
    {index===4?<Courses courses={courses}/>:<p className={styles.notToScale}>Concept illustration · Not to scale</p>}</div>
   </section>)}
  </div>
 </section>;
}
