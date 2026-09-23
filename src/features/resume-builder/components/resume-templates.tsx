import type { ResumeBuilderInput, ResumeTemplateId } from "../types";
import { Mail } from "lucide-react";

interface TemplateProps {
  data: ResumeBuilderInput;
}

export function ResumeSheet({ data, template = "modern" }: { data: ResumeBuilderInput; template?: ResumeTemplateId }) {
  if (template === "classic") {
    return <ClassicTemplate data={data} />;
  }
  if (template === "minimal") {
    return <MinimalTemplate data={data} />;
  }
  return <ModernTemplate data={data} />;
}

/* ==========================================================================
   1. CLASSIC TEMPLATE
   Traditional, centered header, serif accents, clean horizontal rules.
   ========================================================================== */
function ClassicTemplate({ data }: TemplateProps) {
  const { personalInfo: p, summary, education, skills, projects, experience, certifications, achievements, languages, optionalSections } = data;

  return (
    <div className="resume-sheet classic-template bg-white text-slate-900 font-serif leading-relaxed text-[13px] w-full max-w-[210mm] min-h-[297mm] mx-auto p-[14mm] box-border shadow-sm print:shadow-none print:p-0">
      {/* Header */}
      <header className="text-center pb-3 border-b-2 border-slate-800">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
          {p.fullName || "Candidate Name"}
        </h1>
        {p.professionalTitle && (
          <p className="text-sm font-sans font-medium text-slate-700 mt-0.5 tracking-wide">
            {p.professionalTitle}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-2 font-sans">
          {p.email && (
            <a href={`mailto:${p.email}`} className="hover:underline flex items-center gap-1">
              {p.email}
            </a>
          )}
          {p.phone && <span>· {p.phone}</span>}
          {p.location && <span>· {p.location}</span>}
          {p.linkedinUrl && (
            <span>
              ·{" "}
              <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="text-slate-800 hover:underline">
                LinkedIn
              </a>
            </span>
          )}
          {p.githubUrl && (
            <span>
              ·{" "}
              <a href={p.githubUrl} target="_blank" rel="noreferrer" className="text-slate-800 hover:underline">
                GitHub
              </a>
            </span>
          )}
          {p.portfolioUrl && (
            <span>
              ·{" "}
              <a href={p.portfolioUrl} target="_blank" rel="noreferrer" className="text-slate-800 hover:underline">
                Portfolio
              </a>
            </span>
          )}
        </div>
      </header>

      {/* Summary */}
      {summary?.trim() && (
        <section className="mt-3.5">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Professional Summary
          </h2>
          <p className="text-slate-700 font-sans text-xs leading-normal">{summary}</p>
        </section>
      )}

      {/* Education */}
      {education?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Education
          </h2>
          <div className="space-y-2">
            {education.map((edu) => (
              <div key={edu.id} className="text-xs font-sans">
                <div className="flex justify-between items-baseline font-semibold text-slate-900">
                  <span>{edu.institution}</span>
                  <span className="font-normal text-slate-600 tabular-nums">
                    {[edu.startYear, edu.endYear].filter(Boolean).join(" – ")}
                  </span>
                </div>
                <div className="flex justify-between items-baseline italic text-slate-700">
                  <span>
                    {edu.degree}
                    {edu.location ? `, ${edu.location}` : ""}
                  </span>
                  {edu.cgpa && <span className="not-italic text-slate-600 font-medium">CGPA/Score: {edu.cgpa}</span>}
                </div>
                {edu.relevantCoursework && (
                  <p className="text-[11px] text-slate-600 mt-0.5">Coursework: {edu.relevantCoursework}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Experience */}
      {experience?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Experience & Internships
          </h2>
          <div className="space-y-2.5">
            {experience.map((exp) => (
              <div key={exp.id} className="text-xs font-sans">
                <div className="flex justify-between items-baseline font-semibold text-slate-900">
                  <span>{exp.company}</span>
                  <span className="font-normal text-slate-600 tabular-nums">
                    {exp.startDate} – {exp.current ? "Present" : exp.endDate}
                  </span>
                </div>
                <div className="italic text-slate-700 mb-1">
                  {exp.title}
                  {exp.location ? ` — ${exp.location}` : ""}
                </div>
                {exp.description && <p className="text-slate-700 mb-1 leading-relaxed">{exp.description}</p>}
                {exp.keyContributions && exp.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 space-y-0.5 text-slate-700">
                    {exp.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects */}
      {projects?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Technical Projects
          </h2>
          <div className="space-y-2.5">
            {projects.map((proj) => (
              <div key={proj.id} className="text-xs font-sans">
                <div className="flex justify-between items-baseline">
                  <span className="font-semibold text-slate-900">
                    {proj.name}
                    {proj.technologies?.length > 0 && (
                      <span className="font-normal text-slate-600 text-[11px] ml-2">
                        | {proj.technologies.join(", ")}
                      </span>
                    )}
                  </span>
                  <div className="flex gap-2 text-[11px] text-slate-600">
                    {proj.githubUrl && (
                      <a href={proj.githubUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        Code
                      </a>
                    )}
                    {proj.liveDemoUrl && (
                      <a href={proj.liveDemoUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        Live Demo
                      </a>
                    )}
                  </div>
                </div>
                {proj.description && <p className="text-slate-700 mt-0.5 leading-relaxed">{proj.description}</p>}
                {proj.keyContributions && proj.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 mt-0.5 space-y-0.5 text-slate-700">
                    {proj.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      {skills?.some((cat) => cat.skills?.length > 0) && (
        <section className="mt-3.5">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Technical Skills
          </h2>
          <div className="space-y-1 text-xs font-sans">
            {skills
              .filter((cat) => cat.skills?.length > 0)
              .map((cat, idx) => (
                <div key={idx} className="flex flex-wrap gap-1 items-baseline">
                  <span className="font-semibold text-slate-800 min-w-[140px]">{cat.category}:</span>
                  <span className="text-slate-700">{cat.skills.join(", ")}</span>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Certifications & Achievements */}
      {(certifications?.length > 0 || achievements?.length > 0) && (
        <div className="grid grid-cols-2 gap-4 mt-3.5 font-sans text-xs">
          {certifications?.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                Certifications
              </h2>
              <ul className="list-disc list-outside ml-4 space-y-1 text-slate-700">
                {certifications.map((c) => (
                  <li key={c.id}>
                    <span className="font-medium text-slate-900">{c.name}</span>
                    {c.issuer && <span className="text-slate-600"> — {c.issuer}</span>}
                    {c.issueDate && <span className="text-slate-500 tabular-nums"> ({c.issueDate})</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {achievements?.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
                Achievements
              </h2>
              <ul className="list-disc list-outside ml-4 space-y-1 text-slate-700">
                {achievements.map((a) => (
                  <li key={a.id}>
                    <span className="font-medium text-slate-900">{a.title}</span>
                    {a.description && <span className="text-slate-600">: {a.description}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Languages & Optional */}
      {languages?.length > 0 && (
        <section className="mt-3.5 font-sans text-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Languages
          </h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-700">
            {languages.map((l) => (
              <span key={l.id}>
                <strong className="font-semibold text-slate-900">{l.language}</strong> ({l.proficiency})
              </span>
            ))}
          </div>
        </section>
      )}

      {optionalSections?.publications && optionalSections.publications.length > 0 && (
        <section className="mt-3.5 font-sans text-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-0.5 mb-1.5">
            Publications
          </h2>
          <ul className="list-disc list-outside ml-4 space-y-0.5 text-slate-700">
            {optionalSections.publications.map((pub) => (
              <li key={pub.id}>
                <span className="font-semibold text-slate-900">{pub.title}</span>
                {pub.publisher && <span>, {pub.publisher}</span>}
                {pub.date && <span> ({pub.date})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ==========================================================================
   2. MODERN TEMPLATE
   Crisp sans-serif, bold left header, blue accent lines, structured badges.
   ========================================================================== */
function ModernTemplate({ data }: TemplateProps) {
  const { personalInfo: p, summary, education, skills, projects, experience, certifications, achievements, languages, optionalSections } = data;

  return (
    <div className="resume-sheet modern-template bg-white text-slate-900 font-sans leading-relaxed text-[13px] w-full max-w-[210mm] min-h-[297mm] mx-auto p-[14mm] box-border shadow-sm print:shadow-none print:p-0">
      {/* Header */}
      <header className="pb-3 border-b-2 border-indigo-600 flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {p.fullName || "Candidate Name"}
          </h1>
          {p.professionalTitle && (
            <p className="text-sm font-semibold text-indigo-700 mt-0.5">
              {p.professionalTitle}
            </p>
          )}
        </div>

        <div className="flex flex-col text-xs text-slate-600 gap-0.5 text-right sm:text-right">
          {p.email && (
            <a href={`mailto:${p.email}`} className="hover:text-indigo-600 flex items-center justify-end gap-1">
              <Mail className="h-3 w-3 inline text-slate-400" /> {p.email}
            </a>
          )}
          <div className="flex items-center justify-end gap-2 text-[11px] text-slate-500">
            {p.phone && <span>{p.phone}</span>}
            {p.location && <span>• {p.location}</span>}
          </div>
          <div className="flex items-center justify-end gap-2 text-[11px] text-indigo-700 font-medium">
            {p.linkedinUrl && (
              <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="hover:underline">
                LinkedIn
              </a>
            )}
            {p.githubUrl && (
              <a href={p.githubUrl} target="_blank" rel="noreferrer" className="hover:underline">
                GitHub
              </a>
            )}
            {p.portfolioUrl && (
              <a href={p.portfolioUrl} target="_blank" rel="noreferrer" className="hover:underline">
                Portfolio
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Summary */}
      {summary?.trim() && (
        <section className="mt-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1 flex items-center gap-2">
            Professional Summary
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <p className="text-slate-700 text-xs leading-normal">{summary}</p>
        </section>
      )}

      {/* Experience */}
      {experience?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
            Experience & Internships
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <div className="space-y-2.5">
            {experience.map((exp) => (
              <div key={exp.id} className="text-xs">
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-slate-900">{exp.title}</span>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                    {exp.startDate} – {exp.current ? "Present" : exp.endDate}
                  </span>
                </div>
                <div className="flex justify-between items-baseline text-slate-600 mb-1 text-[11px]">
                  <span className="font-medium text-slate-700">{exp.company}</span>
                  {exp.location && <span>{exp.location}</span>}
                </div>
                {exp.description && <p className="text-slate-700 mb-1 leading-relaxed">{exp.description}</p>}
                {exp.keyContributions && exp.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 space-y-0.5 text-slate-700">
                    {exp.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects */}
      {projects?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
            Key Projects
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <div className="space-y-2.5">
            {projects.map((proj) => (
              <div key={proj.id} className="text-xs">
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-slate-900">{proj.name}</span>
                  <div className="flex gap-2 text-[11px] text-indigo-700 font-medium">
                    {proj.githubUrl && (
                      <a href={proj.githubUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        Repository
                      </a>
                    )}
                    {proj.liveDemoUrl && (
                      <a href={proj.liveDemoUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        Live Demo
                      </a>
                    )}
                  </div>
                </div>
                {proj.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 my-1">
                    {proj.technologies.map((t, idx) => (
                      <span key={idx} className="bg-slate-100 text-slate-700 rounded px-1.5 py-0.2 text-[10px] font-mono">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {proj.description && <p className="text-slate-700 text-xs leading-relaxed">{proj.description}</p>}
                {proj.keyContributions && proj.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 mt-1 space-y-0.5 text-slate-700">
                    {proj.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      {skills?.some((cat) => cat.skills?.length > 0) && (
        <section className="mt-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
            Technical Skills
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <div className="space-y-1.5 text-xs">
            {skills
              .filter((cat) => cat.skills?.length > 0)
              .map((cat, idx) => (
                <div key={idx} className="flex flex-wrap items-baseline gap-1.5">
                  <span className="font-semibold text-slate-800 text-[11px] min-w-[140px] uppercase tracking-wide">
                    {cat.category}:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {cat.skills.map((s, sIdx) => (
                      <span key={sIdx} className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded text-[11px]">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Education */}
      {education?.length > 0 && (
        <section className="mt-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
            Education
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <div className="space-y-2">
            {education.map((edu) => (
              <div key={edu.id} className="text-xs">
                <div className="flex justify-between items-baseline font-bold text-slate-900">
                  <span>{edu.institution}</span>
                  <span className="font-normal text-slate-500 text-[11px] tabular-nums">
                    {[edu.startYear, edu.endYear].filter(Boolean).join(" – ")}
                  </span>
                </div>
                <div className="flex justify-between items-baseline text-slate-700">
                  <span>
                    {edu.degree}
                    {edu.location ? ` • ${edu.location}` : ""}
                  </span>
                  {edu.cgpa && <span className="text-slate-600 font-medium text-[11px]">CGPA: {edu.cgpa}</span>}
                </div>
                {edu.relevantCoursework && (
                  <p className="text-[11px] text-slate-500 mt-0.5">Relevant: {edu.relevantCoursework}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications & Achievements */}
      {(certifications?.length > 0 || achievements?.length > 0) && (
        <div className="grid grid-cols-2 gap-4 mt-3.5 text-xs">
          {certifications?.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
                Certifications
                <span className="flex-1 h-px bg-slate-200" />
              </h2>
              <ul className="space-y-1 text-slate-700">
                {certifications.map((c) => (
                  <li key={c.id} className="border-l-2 border-slate-200 pl-2">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.issuer} {c.issueDate ? `(${c.issueDate})` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {achievements?.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-2">
                Key Achievements
                <span className="flex-1 h-px bg-slate-200" />
              </h2>
              <ul className="space-y-1 text-slate-700">
                {achievements.map((a) => (
                  <li key={a.id} className="border-l-2 border-slate-200 pl-2">
                    <div className="font-semibold text-slate-900">{a.title}</div>
                    {a.description && <div className="text-[11px] text-slate-600">{a.description}</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Languages & Optional */}
      {languages?.length > 0 && (
        <section className="mt-3.5 text-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1 flex items-center gap-2">
            Languages
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <div className="flex flex-wrap gap-3 text-slate-700">
            {languages.map((l) => (
              <span key={l.id} className="text-xs">
                <span className="font-semibold text-slate-900">{l.language}</span>{" "}
                <span className="text-slate-500">({l.proficiency})</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {optionalSections?.interests && optionalSections.interests.length > 0 && (
        <section className="mt-3.5 text-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-1 flex items-center gap-2">
            Interests
            <span className="flex-1 h-px bg-slate-200" />
          </h2>
          <p className="text-slate-600">{optionalSections.interests.join(" • ")}</p>
        </section>
      )}
    </div>
  );
}

/* ==========================================================================
   3. MINIMAL TEMPLATE
   Swiss minimalism, generous margins, strict monochrome hierarchy.
   ========================================================================== */
function MinimalTemplate({ data }: TemplateProps) {
  const { personalInfo: p, summary, education, skills, projects, experience, certifications, achievements, languages, optionalSections } = data;

  return (
    <div className="resume-sheet minimal-template bg-white text-slate-950 font-sans leading-relaxed text-[12.5px] w-full max-w-[210mm] min-h-[297mm] mx-auto p-[14mm] box-border shadow-sm print:shadow-none print:p-0">
      {/* Header */}
      <header className="mb-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          {p.fullName || "Candidate Name"}
        </h1>
        {p.professionalTitle && (
          <p className="text-xs uppercase tracking-widest font-semibold text-slate-500 mt-1">
            {p.professionalTitle}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-2 font-mono">
          {p.email && <span>{p.email}</span>}
          {p.phone && <span>/ {p.phone}</span>}
          {p.location && <span>/ {p.location}</span>}
          {p.linkedinUrl && (
            <span>
              /{" "}
              <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="underline">
                linkedin
              </a>
            </span>
          )}
          {p.githubUrl && (
            <span>
              /{" "}
              <a href={p.githubUrl} target="_blank" rel="noreferrer" className="underline">
                github
              </a>
            </span>
          )}
        </div>
      </header>

      {/* Summary */}
      {summary?.trim() && (
        <section className="mb-3.5">
          <p className="text-slate-800 text-xs leading-relaxed max-w-3xl">{summary}</p>
        </section>
      )}

      {/* Experience */}
      {experience?.length > 0 && (
        <section className="mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
            Experience
          </h2>
          <div className="space-y-3">
            {experience.map((exp) => (
              <div key={exp.id}>
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-slate-950">{exp.company}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {exp.startDate} – {exp.current ? "Present" : exp.endDate}
                  </span>
                </div>
                <div className="text-xs text-slate-700 font-medium mb-1">{exp.title}</div>
                {exp.description && <p className="text-slate-700 text-xs mb-1">{exp.description}</p>}
                {exp.keyContributions && exp.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 space-y-0.5 text-slate-700 text-xs">
                    {exp.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects */}
      {projects?.length > 0 && (
        <section className="mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
            Projects
          </h2>
          <div className="space-y-3">
            {projects.map((proj) => (
              <div key={proj.id}>
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-slate-950">{proj.name}</span>
                  <div className="flex gap-2 font-mono text-[11px] text-slate-500">
                    {proj.githubUrl && (
                      <a href={proj.githubUrl} target="_blank" rel="noreferrer" className="underline">
                        code
                      </a>
                    )}
                    {proj.liveDemoUrl && (
                      <a href={proj.liveDemoUrl} target="_blank" rel="noreferrer" className="underline">
                        demo
                      </a>
                    )}
                  </div>
                </div>
                {proj.technologies?.length > 0 && (
                  <div className="text-[11px] font-mono text-slate-500 mb-0.5">
                    stack: {proj.technologies.join(", ")}
                  </div>
                )}
                {proj.description && <p className="text-slate-700 text-xs">{proj.description}</p>}
                {proj.keyContributions && proj.keyContributions.length > 0 && (
                  <ul className="list-disc list-outside ml-4 mt-1 space-y-0.5 text-slate-700 text-xs">
                    {proj.keyContributions.filter(Boolean).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      {skills?.some((cat) => cat.skills?.length > 0) && (
        <section className="mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
            Skills
          </h2>
          <div className="space-y-1 text-xs">
            {skills
              .filter((cat) => cat.skills?.length > 0)
              .map((cat, idx) => (
                <div key={idx} className="flex gap-2">
                  <span className="font-medium text-slate-500 w-32 shrink-0">{cat.category}</span>
                  <span className="text-slate-800">{cat.skills.join(", ")}</span>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Education */}
      {education?.length > 0 && (
        <section className="mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
            Education
          </h2>
          <div className="space-y-2">
            {education.map((edu) => (
              <div key={edu.id} className="flex justify-between items-baseline text-xs">
                <div>
                  <span className="font-bold text-slate-950">{edu.institution}</span>
                  <div className="text-slate-700">{edu.degree}</div>
                  {edu.cgpa && <div className="text-slate-500 text-[11px]">Score: {edu.cgpa}</div>}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {[edu.startYear, edu.endYear].filter(Boolean).join(" – ")}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications & Achievements */}
      {(certifications?.length > 0 || achievements?.length > 0) && (
        <div className="grid grid-cols-2 gap-4 mb-4 text-xs">
          {certifications?.length > 0 && (
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
                Certifications
              </h2>
              <ul className="space-y-1 text-slate-700">
                {certifications.map((c) => (
                  <li key={c.id}>
                    <span className="font-semibold text-slate-900">{c.name}</span>
                    {c.issuer && <span className="text-slate-500">, {c.issuer}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {achievements?.length > 0 && (
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-2">
                Achievements
              </h2>
              <ul className="space-y-1 text-slate-700">
                {achievements.map((a) => (
                  <li key={a.id}>
                    <span className="font-semibold text-slate-900">{a.title}</span>
                    {a.description && <span className="text-slate-500">: {a.description}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Languages */}
      {languages?.length > 0 && (
        <section className="text-xs">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-1 mb-1.5">
            Languages
          </h2>
          <div className="flex flex-wrap gap-4 text-slate-700">
            {languages.map((l) => (
              <span key={l.id}>
                {l.language} <span className="text-slate-400">({l.proficiency})</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
