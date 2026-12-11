import { JsonLd } from '../../components/seo';
import { organization, courseList } from '../../lib/seo';
import '../home-design.css';
import HeroMotion from '../../components/hero-motion';
import { BlurFade } from '../../components/magicui/blur-fade';
import HomeCurriculum from '../../components/home-curriculum';
import { getCourses, getContent } from '../../lib/catalog';
import Batches from '../../components/batches';
import DesignFlow from '../../components/design-flow';
import FAQ from '../../components/faq';
import Link from 'next/link';
import { ArrowRight, Cpu, Monitor, Layers3 } from 'lucide-react';
import { CourseCard, Art } from '../../components/catalog';

export const metadata = { alternates: { canonical: '/' } };
export const dynamic = 'force-dynamic';

export default async function Home() {
  const courses = await getCourses();
  const content = await getContent();
  return (
    <>
      <noscript><style>{".sq-about-reveal{opacity:1!important;filter:none!important;transform:none!important}"}</style></noscript>
      <JsonLd data={organization()} />
      <JsonLd data={courseList(courses)} />
      <section className="original-home-hero">
        <div className="wrap original-hero-inner">
          <div className="original-hero-copy">
            <p className="eyebrow">Online VLSI Training</p>
            <h1>
              {content.heroTitle === 'Turn logic into design.' ||
              content.heroTitle === 'Turn Logic Into Design.' ? (
                <>
                  Turn Logic
                  <br />
                  Into <em>Design.</em>
                </>
              ) : (
                content.heroTitle
              )}
            </h1>
            <p className="original-intro">{content.heroDescription}</p>
            <div className="actions">
              <Link className="original-pill primary" href="/enquiry">
                Open Enquiry Form
              </Link>
              <Link className="original-pill outline" href="/courses">
                Explore the Courses
              </Link>
            </div>
          </div>
          <HeroMotion />
        </div>
      </section>
      <div className="original-facts">
        <div className="wrap strip">
          <span>
            <Cpu />3 specialized programs
          </span>
          <span>
            <Layers3 />
            {courses.reduce((sum, c) => sum + c.modules.length, 0)} curriculum modules
          </span>
          <span>
            <Monitor />
            Online learning
          </span>
        </div>
      </div>
      <section className="wrap section">
        <div className="sectionhead">
          <div>
            <span className="eyebrow">FIND YOUR SPECIALIZATION</span>
            <h2>Explore our courses</h2>
          </div>
          <Link className="textlink" href="/courses">
            All courses <ArrowRight size={18} />
          </Link>
        </div>
        <div className="cards">
          {courses.map((course) => (
            <CourseCard key={course.slug} course={course} />
          ))}
        </div>
      </section>
      <section className="original-lab" id="flow">
        <div className="wrap section">
          <div className="original-lab-head">
            <span className="eyebrow">Physical design workflow</span>
            <h2>Explore RTL to GDSII.</h2>
            <p>Select a stage to see what you’ll study and where it fits on the chip.</p>
          </div>
          <DesignFlow />
        </div>
      </section>
      <section className="wrap section split">
        <Art slug="practice" />
        <div>
          <span className="eyebrow">PRACTICAL LEARNING</span>
          <h2>Hands-on practice in Cadence Innovus.</h2>
          <p>
            Explore physical design workflows from floorplanning and placement to routing and
            implementation analysis.
          </p>
          <Link className="textlink" href="/courses/physical-design">
            Discover physical design <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <HomeCurriculum courses={courses} />
      <section className="purpose">
        <div className="wrap section split">
          <div>
            <span className="eyebrow light">WHY WE STARTED SILIQUANTA</span>
            <h2>{content.purposeTitle}</h2>
          </div>
          <BlurFade className="sq-about-reveal" inView inViewMargin="0px" blur="2px" offset={8} duration={0.36}>
            <p>{content.purposeDescription}</p>
            <Link className="button secondary" href="/about">
              Our approach <ArrowRight size={18} />
            </Link>
          </BlurFade>
        </div>
      </section>
      <Batches />
      <section className="wrap section">
        <div className="marketing-card">
          <span className="eyebrow">FREE LEARNING SESSIONS</span>
          <h2>Explore VLSI before enrolling.</h2>
          <p>Join an upcoming free webinar or demo class and meet the training team.</p>
          <Link className="button" href="/events">
            View free sessions <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <FAQ />
      <section className="wrap section cta">
        <h2>Ready to take the next step?</h2>
        <p>Discuss your learning goals with our admissions team.</p>
        <Link className="button" href="/enquiry">
          Enquire now <ArrowRight size={18} />
        </Link>
      </section>
    </>
  );
}
