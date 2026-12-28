import React from 'react';
import SEO from '../components/SEO';
import {
  MapPin,
  Terminal,
  Activity,
  BookOpen,
  ExternalLink,
  Dumbbell,
  Tv,
  Cpu,
} from 'lucide-react';

const Section = ({ icon, title, children }) => {
  const Icon = icon;

  return (
    <div className="mb-10">
      <div className="text-accent mb-4 flex items-center gap-3">
        <Icon size={24} aria-hidden="true" />
        <h2 className="text-text-strong text-xl font-bold">{title}</h2>
      </div>
      <div className="text-text-muted space-y-4 pl-9 leading-relaxed">
        {children}
      </div>
    </div>
  );
};

const Link = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="border-border-strong text-text-strong hover:border-accent hover:text-accent-hover mx-1 inline-flex items-center gap-1 border-b pb-0.5 transition-colors"
  >
    {children}
    <ExternalLink size={12} />
  </a>
);

const Now = () => {
  return (
    <div className="mx-auto max-w-3xl pt-4 pb-12">
      <SEO
        title="Now"
        description="Current focus: Google Search AI, 10k training, and recovery."
        url="https://pratapaditya.com/now"
      />

      <header className="border-border mb-12 border-b pb-8">
        <h1 className="text-text-strong mb-4 text-4xl font-bold tracking-tight">
          What I'm up to these days.
        </h1>
        <p className="text-text-muted font-mono text-sm">
          Updated January 2026
        </p>
      </header>

      <div className="animate-fade-in-up">
        {/* 1. LOCATION */}
        <Section icon={MapPin} title="Living in Bangalore">
          <p>
            I moved here in July 2025. Still exploring the city's parks, cafes,
            and infamous traffic. It feels like home now.
          </p>
        </Section>

        {/* 2. TECH */}
        <Section icon={Terminal} title="Tech">
          <div>
            <strong className="text-text-strong mb-1 block">
              Building at Google
            </strong>
            <p>
              I am working on <strong>Personalization in Search</strong>,
              specifically for AI Mode.
            </p>
          </div>

          <div>
            <strong className="text-text-strong mb-1 block">Tinkering</strong>
            <p>
              I am actively exploring the latest developments in AI and building
              experimental projects to test new ideas. You can find my code on
              <Link href="https://github.com/pratapaditya1997">GitHub</Link>.
            </p>
          </div>
        </Section>

        {/* 3. FITNESS */}
        <Section icon={Activity} title="Fitness">
          <div>
            <strong className="text-text-strong mb-1 block">Running</strong>
            <p>
              After finishing my first Half Marathon in December 2025, I am
              currently optimizing for speed over distance. Chasing new PBs in
              the 5k and 10k. Follow my training on{' '}
              <Link href="https://www.strava.com/athletes/96690326">
                Strava
              </Link>
              .
            </p>
          </div>

          <div>
            <strong className="text-text-strong mb-1 block">
              Strength Training
            </strong>
            <p>
              Now that the hand plaster is finally off, I am back in the gym.
              The goal is straightforward: regaining the muscle mass lost during
              recovery and building a stronger foundation.
            </p>
          </div>
        </Section>

        {/* 4. CONSUMPTION */}
        <Section icon={BookOpen} title="Reading & Watching">
          <div>
            <strong className="text-text-strong mb-1 block">Books</strong>
            <p>
              I recently finished <em>Early Indians</em> and{' '}
              <em>Freakonomics</em>. Next on my list is{' '}
              <em>How to Fail at Almost Everything and Still Win Big</em>. Check
              out my shelf on{' '}
              <Link href="https://www.goodreads.com/user/show/134880711-aditya-pratap-singh">
                Goodreads
              </Link>
              .
            </p>
          </div>

          <div>
            <strong className="text-text-strong mb-1 block">Watching</strong>
            <p>
              Currently watching <em>Explained</em> on Netflix. I am also
              planning to watch the <em>The Thinking Game</em> documentary on
              Demis Hassabis next.
            </p>
          </div>
        </Section>
      </div>

      <div className="border-border text-text-muted mt-16 border-t pt-8 text-sm italic">
        <p>
          This is a "
          <a
            href="https://nownownow.com/about"
            target="_blank"
            className="hover:text-accent-hover underline"
            rel="noopener noreferrer"
          >
            now page
          </a>
          ", and you should make one too.
        </p>
      </div>
    </div>
  );
};

export default Now;
