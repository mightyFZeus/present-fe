import Link from "next/link";
import { ArrowLeft, ArrowUpRight, GraduationCap, MicVocal, Presentation, UsersRound } from "lucide-react";
import { PublicPage } from "./GuidePage";
import { PublicIntro } from "./PublicIntro";
import { ResourceAccordion } from "./ResourceAccordion";
import { SlideExample } from "./SlideExample";
import { audiences, guides, type Audience, type Guide } from "./resourceContent";
import "./resources.css";

const roleIcons = { founders: Presentation, educators: GraduationCap, speakers: MicVocal, trainers: UsersRound };

function GuideLink({ guide }: { guide: Guide }) {
  return <Link href={guide.path} className="resource-link">
    <span>{guide.heading} {guide.emphasis}</span><ArrowUpRight size={22} aria-hidden="true" />
  </Link>;
}

function StartLink() {
  return <Link className="landing-primary-link" href="/login">
    Try it with your slides <ArrowUpRight size={18} aria-hidden="true" />
  </Link>;
}

function Steps({ steps }: { steps: Guide["steps"] | Audience["steps"] }) {
  return <ResourceAccordion steps items={steps.map(([title, ...paragraphs]) => ({ title, paragraphs }))} />;
}

export function Resources() {
  return <PublicPage page="resources">
    <PublicIntro page="resources" title={<>Guides <em>and examples.</em></>}>
      <p>Choose a role to see how Klydie matches a sentence to a slide. Open a guide to try it with your own deck.</p>
    </PublicIntro>
    <div className="landing-paper">
      <div className="landing-shell guide-layout resource-list">
        <nav className="resource-roles" aria-label="Examples by role">
          <h2>By role</h2>
          <div>
            {audiences.map(({ path, role }) => {
              const Icon = roleIcons[role];
              return <Link href={path} key={path}>
                <Icon size={19} aria-hidden="true" /><span>{role}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>;
            })}
          </div>
        </nav>
        <section>
          <h2>Presentation guides</h2>
          <ResourceAccordion items={guides.map((guide) => ({
            title: guide.label, paragraphs: [guide.preview, guide.example], href: guide.path,
          }))} />
        </section>
      </div>
    </div>
    <div className="landing-shell resource-next">
      <p>Need help with an upload or your account? <Link href="/support">Visit support</Link></p>
      <StartLink />
    </div>
  </PublicPage>;
}

export function ResourceGuide({ guide }: { guide: Guide }) {
  return <PublicPage page="resources">
    <div className="landing-shell resource-heading">
      <Link href="/resources"><ArrowLeft aria-hidden="true" size={17} /> All resources</Link>
      <h1>{guide.heading} <em>{guide.emphasis}</em></h1>
      <p>{guide.description}</p>
    </div>
    <div className="landing-paper">
      <article className="landing-shell guide-layout resource-list resource-guide">
        <aside>
          <h2>Presenter tip</h2>
          <p>{guide.tip}</p>
          <Link href="/support">Get help with Klydie</Link>
        </aside>
        <section>
          <h2>Step by step</h2>
          <Steps steps={guide.steps} />
        </section>
      </article>
    </div>
    <div className="landing-shell resource-next"><StartLink />
      <GuideLink guide={guides[(guides.indexOf(guide) + 1) % guides.length]} />
    </div>
  </PublicPage>;
}

export function AudiencePage({ audience }: { audience: Audience }) {
  return <PublicPage page="audience">
    <div className="landing-shell audience-intro">
      <div className="resource-heading">
        <Link href="/resources"><ArrowLeft aria-hidden="true" size={17} /> All resources</Link>
        <p className="audience-name">Klydie for {audience.role}</p>
        <h1>{audience.heading} <em>{audience.emphasis}</em></h1>
        <p>{audience.description}</p>
        <StartLink />
      </div>
      <SlideExample name={audience.example} slides={audience.slides} />
    </div>
    <section className="landing-paper">
      <div className="landing-shell guide-layout resource-list">
        <div>
          <h2>{audience.lesson}</h2>
          <p>Try these steps with your own slides.</p>
        </div>
        <Steps steps={audience.steps} />
      </div>
    </section>
    <div className="landing-shell resource-next">
      <Link href="/resources">All resources</Link><GuideLink guide={audience.guide} />
    </div>
  </PublicPage>;
}
