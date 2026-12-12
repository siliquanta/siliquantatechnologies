import type { ReactNode } from 'react';
import Viewer from './viewer';
import styles from './prestige.module.css';

const phases = [
  { id:'inside-silicon', number:'02', label:'Inside Silicon', title:'Beyond the surface.', copy:'Lift the champagne-gold plate to reveal SRAM arrays, miniature logic cells and the routes that connect them.', poster:'silicon' },
  { id:'tunnel-entrance', number:'03', label:'Tunnel Entrance', title:'Every connection matters.', copy:'Follow converging copper and gold pathways through three precision-machined frames into the circuit.', poster:'gateway' },
  { id:'signal-tunnel', number:'04', label:'Signal Tunnel & Grand Reveal', title:'Follow the signal.', copy:'Travel along the tunnel’s metal traces, emerge at the far end, then pull back to the complete assembled processor.', poster:'tunnel' },
] as const;

function Still({name, first=false}:{name:string;first?:boolean}){
  // Identical artwork at every breakpoint. The rendering engine also uses this 720:500 frame.
  return <img className={styles.still} aria-hidden="true" alt="" src={`/art/silicon-prestige/${name}.svg`}
      width={720} height={500} loading={first?'eager':'lazy'} fetchPriority={first?'high':'low'} />;
}

export default function PrestigeStory({children}:{children:ReactNode}){
  return <section id="silicon-prestige" aria-label="Silicon Prestige: Cinematic Tunnel Edition" className={`original-home-hero ${styles.story}`}>
    <Viewer />
    <div className={styles.track} data-prestige-track>
      <div className={`${styles.scene} ${styles.opening}`} data-prestige-chapter="1">
        <Still name="processor" first/>
        {children}
        <p className={`wrap ${styles.hint}`} aria-hidden="true">↓ &nbsp; Scroll to enter the chip</p>
      </div>
      {phases.map(chapter=><section className={`${styles.scene} ${chapter.number==='04'? styles.tunnel : ''}`} key={chapter.id} id={chapter.id} aria-labelledby={`${chapter.id}-title`} data-prestige-chapter={chapter.number}>
        <Still name={chapter.poster}/>
        <div className={`wrap ${styles.sceneCopy}`}>
          <div className={styles.card}>
            <p className={styles.label}>{chapter.number} / {chapter.label}</p>
            <h2 id={`${chapter.id}-title`}>{chapter.title}</h2>
            <p>{chapter.copy}</p>
          </div>
        </div>
        {chapter.number==='04' && <div className={styles.reveal} data-prestige-reveal>
          <Still name="processor"/>
          <div className={`wrap ${styles.sceneCopy}`}>
            <div className={styles.card}>
              <p className={styles.label}>04 / The Grand Reveal</p>
              <h2>Turn Logic Into Design.</h2>
              <p>SiliQuanta Technologies</p>
            </div>
          </div>
        </div>}
      </section>)}
    </div>
  </section>;
}
