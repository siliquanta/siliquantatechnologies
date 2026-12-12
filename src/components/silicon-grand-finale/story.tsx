import type {ReactNode} from 'react';
import {chapters} from './chapters.mjs';
import Viewer from './viewer';
import styles from './grand.module.css';

function Poster({index, first=false}:{index:number; first?:boolean}){
  return <img className={styles.poster} src={'/art/grand-finale/chapter-'+(index+1)+'.svg'}
    alt="" aria-hidden="true" width={800} height={540} loading={first?'eager':'lazy'}/>;
}

export default function GrandFinale({children}:{children:ReactNode}){
  return <section id="silicon-grand-finale" className={'original-home-hero '+styles.story} aria-label="Mark 2: Cinematic Precision Grand Finale">
    <div className={styles.sticky} data-grand-sticky>
      <div className={styles.art}><Poster index={0} first/><Viewer/></div>
      <div className={styles.hero} data-grand-hero>{children}</div>
      <div className={styles.captions}>
        {chapters.map((ch,i)=><div className={styles.caption} key={ch[1]} data-grand-caption={i+1}>
          <p className={styles.kicker}>{ch[1]}</p><h2>{ch[2]}</h2><p>{ch[3]}</p>
        </div>)}
      </div>
      <p className={styles.guide} aria-hidden="true"><span>↓ Scroll to explore</span><span data-grand-counter>01 / 09</span></p>
      <div className={styles.progress} aria-hidden="true"><div/></div>
    </div>
    <div className={styles.fallback} aria-label="Grand Finale chapter stills">
      {chapters.slice(1).map((ch,i)=><section key={ch[1]}><Poster index={i+1}/>
        <div className="wrap"><p className={styles.kicker}>{ch[1]}</p><h2>{ch[2]}</h2><p>{ch[3]}</p></div>
      </section>)}
    </div>
  </section>;
}
