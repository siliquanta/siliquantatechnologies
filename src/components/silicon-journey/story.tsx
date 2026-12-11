import type { ReactNode } from 'react';
import Link from 'next/link';
import JourneyCanvas from './viewer';
import styles from './story.module.css';

const chapters = [
  { label: 'Enter the silicon', file: 'silicon', id: 'inside-silicon', title: 'Beyond the surface.', text: 'Dive into the silicon die. Rows of standard cells perform logic, while repeating banks of SRAM store data close to the action.', detail: '01 · STANDARD CELLS    /    02 · SRAM BANKS' },
  { label: 'Travel through circuits', file: 'interconnects', id: 'circuit-paths', title: 'Follow the signal.', text: 'Travel between metal traces. The cyan pulses illustrate signals on routed paths; vias connect one routing layer to the next.', detail: '03 · METAL ROUTING    /    04 · VIAS' },
  { label: 'Transistor architecture', file: 'transistors', id: 'transistors', title: 'Where logic begins.', text: 'Look closer at a FinFET. A gate wraps around narrow fins that form the transistor channels. Contacts connect the device to the routing above.', detail: '05 · GATE    /    06 · FINS    /    07 · CONTACTS' },
  { label: 'Course exploration', file: null, id: 'journey-courses', title: 'Design what comes next.', text: 'Explore the three engineering disciplines behind the chip you just travelled through.', detail: null },
] as const;

export default function SiliconJourney({children,courses}:{children:ReactNode;courses:{title:string;slug:string}[]}) {
  return (
    <section id="silicon-journey" aria-label="SiliQuanta: Journey Inside Silicon" className={`original-home-hero ${styles.journey}`}>
      <JourneyCanvas />
      <div className={styles.track} data-journey-track>
        <div className={`${styles.chapter} ${styles.opening}`} data-journey-stage="0" id="processor">
          <Poster name="processor" first />
          {children}
          <div className={`wrap ${styles.openingFoot}`}>
            <a href="#inside-silicon">↓ <span>Scroll to enter the chip</span></a>
            <a href="#home-courses">Skip to courses ↗</a>
          </div>
        </div>
        {chapters.map((chapter,index)=>(
          <section key={chapter.id} className={`${styles.chapter} ${index===3?styles.final:''}`} id={chapter.id} data-journey-stage={index+1} aria-labelledby={`${chapter.id}-title`}>
            {chapter.file && <Poster name={chapter.file}/>}
            <div className={`wrap ${styles.chapterInner}`}>
              <div className={styles.panel}>
                <p className={styles.kicker}>0{index+2} / {chapter.label}</p>
                <h2 id={`${chapter.id}-title`}>{chapter.title}</h2>
                <p>{chapter.text}</p>
                {chapter.detail && <p className={styles.detail}>{chapter.detail}</p>}
                {index===3 && <ul className={styles.courses}>{courses.map(c=><li key={c.slug}><Link href={`/courses/${c.slug}`}>{c.title}<span aria-hidden="true">↗</span></Link></li>)}</ul>}
              </div>
            </div>
          </section>
        ))}
        <p className={styles.disclaimer}>Illustrative semiconductor architecture · not to scale</p>
      </div>
      <div className={styles.indicator} aria-hidden="true"><span>JOURNEY INSIDE SILICON</span><i/><span>01 / 05</span></div>
    </section>
  );
}

function Poster({name,first=false}:{name:string;first?:boolean}) {
  // Local stills from the same 3D scene (WebP in a static SVG container). Separate mobile crop for a useful fallback.
  return <picture className={styles.poster} aria-hidden="true">
    <source media="(max-width: 720px)" srcSet={`/art/silicon-journey/${name}-mobile.svg`}/>
    <img src={`/art/silicon-journey/${name}.svg`} alt="" width="1080" height="700" loading={first?'eager':'lazy'} fetchPriority={first?'high':'low'}/>
  </picture>;
}
