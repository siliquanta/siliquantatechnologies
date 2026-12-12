import { Suspense } from 'react';
import { JsonLd } from '../../components/seo';
import { organization, courseList } from '../../lib/seo';
import '../home-design.css';
import GoldenPrecision from '../../components/golden-precision/visual';
import goldenStyles from '../../components/golden-precision/visual.module.css';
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
  // The first response shows the authored hero directly, without a streamed
  // hero placeholder that must be swapped in before a visitor can read it.
  // Reuse the authoritative website copy; only the course data can stream later.
  const courses = getCourses();
  // Observe an early rejection while the site-copy read is still pending.
  // HomeContent awaits the original promise and retains its normal error handling.
  void courses.catch(() => {});
  const copy = await getContent();
  return (
    <>
      <JsonLd data={organization()} />
      <section className={`original-home-hero ${goldenStyles.hero}`} data-gold-hero>
        <div className="wrap original-hero-inner">
          <div className="original-hero-copy">
            <p className="eyebrow">Online VLSI Training</p>
            <h1>
              {copy.heroTitle === 'Turn logic into design.' ||
              copy.heroTitle === 'Turn Logic Into Design.' ? (
                <>
                  Turn Logic
                  <br />
                  Into <em>Design.</em>
                </>
              ) : (
                copy.heroTitle
              )}
            </h1>
            <p className="original-intro">{copy.heroDescription}</p>
            <div className="actions">
              <Link className="original-pill primary" href="/enquiry">
                Open Enquiry Form
              </Link>
              <Link className="original-pill outline" href="/courses">
                Explore the Courses
              </Link>
            </div>
          </div>
          <GoldenPrecision />
        </div>
      </section>
      <Suspense fallback={<div style={{ minHeight: '100svh' }} aria-hidden="true" />}>
        <HomeContent courses={courses} copy={copy} />
      </Suspense>
    </>
  );
}
async function HomeContent({ courses, copy }: {
  courses: ReturnType<typeof getCourses>;
  copy: Awaited<ReturnType<typeof getContent>>;
}) {
  const catalog = await courses;
  return (
    <>
      <JsonLd data={courseList(catalog)} />
      <div className="original-facts">
        <div className="wrap strip">
          <span>
            <Cpu />3 specialized programs
          </span>
          <span>
            <Layers3 />
            {catalog.reduce((sum, c) => sum + c.modules.length, 0)} curriculum modules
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
          {catalog.map((course) => (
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
      <HomeCurriculum courses={catalog} />
      <section className="purpose">
        <div className="wrap section split">
          <div>
            <span className="eyebrow light">WHY WE STARTED SILIQUANTA</span>
            <h2>{copy.purposeTitle}</h2>
          </div>
          <div>
            <p>{copy.purposeDescription}</p>
            <Link className="button secondary" href="/about">
              Our approach <ArrowRight size={18} />
            </Link>
          </div>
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
