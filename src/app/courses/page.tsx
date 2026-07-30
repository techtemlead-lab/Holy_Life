import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";

const courses = [
  { code: "HL-101", title: "Healthy Lifestyle Foundations", category: "Lifestyle", lessons: "12 lessons", duration: "4 weeks", level: "Beginner" },
  { code: "HL-204", title: "Nutrition for Sustainable Weight Management", category: "Nutrition", lessons: "16 lessons", duration: "6 weeks", level: "Intermediate" },
  { code: "HL-312", title: "Practical Diabetes Self-Care", category: "Clinical wellness", lessons: "10 lessons", duration: "5 weeks", level: "Guided" },
];

export default function CoursesPage() {
  return (
    <PublicShell>
      <section className="public-page-hero public-page-hero-learning">
        <div className="public-container public-page-hero-grid">
          <div><span className="public-eyebrow">Health learning</span><h1>Structured courses for healthier everyday choices.</h1><p>Learn at your own pace, track progress, and keep useful resources in one member dashboard.</p></div>
          <div className="public-page-hero-note"><Icon name="learning" size={24} /><div><strong>Progress that stays visible</strong><span>Lessons, completion, resources, and certificates share one clear learning area.</span></div></div>
        </div>
      </section>

      <section className="public-section public-section-compact">
        <div className="public-container">
          <div className="public-filter-row">
            <div><strong>Explore courses</strong><span>Phase 1 design catalog</span></div>
            <div className="public-filter-actions"><button type="button">All courses</button><button type="button">Nutrition</button><button type="button">Fitness</button><button type="button">Wellness</button></div>
          </div>
          <div className="course-card-grid">
            {courses.map((course, index) => (
              <article className="course-card" key={course.code}>
                <div className={`course-card-art course-art-${index + 1}`}><span>{course.code}</span><Icon name="book" size={30} /></div>
                <div className="course-card-body"><span>{course.category}</span><h2>{course.title}</h2><div className="course-meta"><span><Icon name="book" size={15} />{course.lessons}</span><span><Icon name="calendar" size={15} />{course.duration}</span></div><div className="course-card-footer"><small>{course.level}</small><Link href="/dashboard/learning/courses">View course <Icon name="arrow-right" size={16} /></Link></div></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section public-section-soft public-section-compact">
        <div className="public-container public-feature-row">
          <div className="feature-icon"><Icon name="learning" size={25} /></div><div><h3>One learning dashboard</h3><p>Continue lessons, access resources, and monitor completion without switching accounts.</p></div>
          <div className="feature-icon"><Icon name="file" size={25} /></div><div><h3>Useful resources</h3><p>Keep lesson notes and downloadable materials organized with each course.</p></div>
          <div className="feature-icon"><Icon name="shield" size={25} /></div><div><h3>Controlled access</h3><p>Paid content and completion rules will be protected by server-side permission checks.</p></div>
        </div>
      </section>
    </PublicShell>
  );
}
