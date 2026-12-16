import { useRef, type ReactNode } from 'react';
import { education } from '../content';
import { useInViewClass, useScrollProgress, useTilt } from '../lib/motion';
import { SectionHead } from './SlotChip';

type Side = 'left' | 'middle' | 'right';

/**
 * One panel of the brochure. The scroll progress (--p) is measured on its slot, which never
 * moves, and the panel inside unfolds in 3D from it (see index.css).
 */
function BrochurePanel({ side, tone, children }: { side: Side; tone: string; children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  useScrollProgress(slot, { start: 0.98, end: 0.42 });
  return (
    <div ref={slot} className={`brochure-slot is-${side}`}>
      <div className={`brochure-panel is-${side} tone-${tone}`}>
        <div className="brochure-panel-inner">{children}</div>
      </div>
    </div>
  );
}

function Pass({ item, index }: { item: (typeof education.earlier)[number]; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useTilt(ref, 7);
  return (
    <li className="pass-wrap" style={{ ['--i' as string]: index }}>
      <div ref={ref} className={item.engineering ? 'pass is-engineering' : 'pass'}>
        <span className="pass-hole" aria-hidden="true" />
        <span className="pass-no" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="pass-kind">{item.kind}</span>
        <h4 className="pass-program">{item.program}</h4>
        <p className="pass-school">{item.school}</p>
        <p className="pass-detail">{item.detail}</p>
        <span className="pass-glare" aria-hidden="true" />
      </div>
    </li>
  );
}

/**
 * Education as a "masterclass": the double degree is a three-panel brochure that unfolds in 3D
 * as it scrolls into view (side by side on large screens, folding down one by one on phones):
 * the degrees and tools, the full timetable, then the labs. The earlier schools are passes that
 * flip in, the engineering school with a blueprint look.
 */
export function Education() {
  const passes = useRef<HTMLUListElement>(null);
  useInViewClass(passes, { threshold: 0.2 });
  const { degree } = education;

  return (
    <section id="education" className="section education" aria-labelledby="education-title">
      <div className="shell">
        <SectionHead slot={education.slot} id="education-title">
          {education.title}
        </SectionHead>
        <p className="education-intro" data-reveal>
          {education.intro}
        </p>

        <div className="brochure">
          <BrochurePanel side="left" tone="ink">
            <p className="brochure-kicker">{degree.kicker}</p>
            <ul className="degrees">
              {degree.degrees.map((item, index) => (
                <li key={item.name} className="degree">
                  {index > 0 && (
                    <span className="degree-plus" aria-hidden="true">
                      +
                    </span>
                  )}
                  <h3 className="degree-name">{item.name}</h3>
                  <p className="degree-note">{item.note}</p>
                </li>
              ))}
            </ul>
            <div className="syllabus-tools">
              <p className="syllabus-title">{degree.toolsTitle}</p>
              <ul className="tool-chips">
                {degree.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </div>
            <svg className="seal" viewBox="0 0 120 120" aria-hidden="true">
              <defs>
                <path id="seal-path" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0" />
              </defs>
              <circle cx="60" cy="60" r="57" className="seal-ring" />
              <circle cx="60" cy="60" r="33" className="seal-ring" />
              <g className="seal-spin">
                <text>
                  <textPath href="#seal-path" textLength="282" lengthAdjust="spacing">
                    {degree.seal}
                  </textPath>
                </text>
              </g>
              <text x="60" y="69" textAnchor="middle" className="seal-center">
                ×2
              </text>
            </svg>
            <p className="brochure-school">
              {degree.school}
              <span>{degree.campus}</span>
            </p>
          </BrochurePanel>

          <BrochurePanel side="middle" tone="paper">
            <h3 className="brochure-title">{degree.timetableTitle}</h3>
            <div className="timetable">
              {degree.timetable.map((group, groupIndex) => {
                const offset = degree.timetable.slice(0, groupIndex).reduce((sum, g) => sum + g.items.length, 0);
                return (
                  <div key={group.group} className="course-group">
                    <h4 className="course-group-title">{group.group}</h4>
                    <ol className="courses" start={offset + 1}>
                      {group.items.map((course, index) => (
                        <li key={course.title} className="course">
                          <span className="course-no" aria-hidden="true">
                            {String(offset + index + 1).padStart(2, '0')}
                          </span>
                          <span className="course-title">{course.title}</span>
                          {course.tag && <span className="course-tag">{course.tag}</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </div>
          </BrochurePanel>

          <BrochurePanel side="right" tone="blue">
            <h3 className="brochure-title">{degree.labsTitle}</h3>
            <ul className="labs">
              {degree.labs.map((lab) => {
                const [tools, ...rest] = lab.detail.split(' · ');
                return (
                  <li key={lab.title} className="lab">
                    <span className="lab-title">{lab.title}</span>
                    <span className="lab-tools">{tools}</span>
                    <span className="lab-detail">{rest.join(' · ')}</span>
                  </li>
                );
              })}
            </ul>
          </BrochurePanel>
        </div>

        <div className="earlier">
          <h3 className="earlier-title" data-reveal>
            {education.earlierTitle}
          </h3>
          <ul ref={passes} className="passes">
            {education.earlier.map((item, index) => (
              <Pass key={item.program} item={item} index={index} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
