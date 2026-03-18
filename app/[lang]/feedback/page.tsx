import type { Metadata } from 'next';
import { SimpleLocale } from '@/i18n';

type PageProps = {
  params: Promise<{ lang: string }>;
};

const COPY = {
  en: {
    meta_title: 'Share Your Feedback — Cuatro Ciénegas',
    meta_description: 'Help us build the best digital experience for one of Earth\'s most extraordinary ecosystems.',
    eyebrow: 'We want to hear from you',
    headline: 'Help Shape\nThis Story',
    body: 'Through a National Geographic Storytelling Grant, we\'re building an immersive digital experience for Cuatro Ciénegas — and we\'d love your feedback on what\'s working, what\'s confusing, and what could be better.',
    schedule_heading: 'Join a live session',
    schedule_sub: 'Book 15 minutes with us. We\'ll walk through the site together and take notes in real time.',
    loom_heading: 'Record yourself on Loom',
    loom_sub: 'Prefer async? Record a short video of yourself exploring the site at your own pace, talking to the camera, and send it our way.',
    loom_cta: 'Open Loom & Record',
    or: 'or',
  },
  es: {
    meta_title: 'Comparte tu Opinión — Cuatro Ciénegas',
    meta_description: 'Ayúdanos a crear la mejor experiencia digital para uno de los ecosistemas más extraordinarios de la Tierra.',
    eyebrow: 'Queremos escucharte',
    headline: 'Ayúdanos a Dar\nForma a Esta Experiencia',
    body: 'Gracias a una National Geographic Storytelling Grant, estamos construyendo una experiencia digital inmersiva sobre Cuatro Ciénegas — y queremos tu retroalimentación sobre qué funciona, qué es confuso y qué podría mejorar.',
    schedule_heading: 'Únete a una sesión en vivo',
    schedule_sub: 'Reserva 15 minutos con nosotros. Exploraremos el sitio juntos y tomaremos notas en tiempo real.',
    loom_heading: 'Grábate en Loom',
    loom_sub: '¿Prefieres lo asíncrono? Graba un video corto explorando el sitio a tu propio ritmo y envíanoslo.',
    loom_cta: 'Abrir Loom y Grabar',
    or: 'o',
  },
} as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  const c = COPY[(lang as SimpleLocale)] ?? COPY.en;
  return {
    title: c.meta_title,
    description: c.meta_description,
  };
}

export default async function FeedbackPage({ params }: PageProps) {
  const { lang } = await params;
  const c = COPY[(lang as SimpleLocale)] ?? COPY.en;

  return (
    <main className="min-h-[var(--app-height)] flex flex-col bg-[var(--color-beige)] text-[var(--color-dark-brown)]">
      {/* Background gradient */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_color-mix(in_oklab,var(--color-turquoise)_18%,transparent),transparent_58%),radial-gradient(circle_at_bottom,_color-mix(in_oklab,var(--color-olive)_16%,transparent),transparent_60%)]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-10 md:py-14 flex flex-col gap-8 md:gap-10">

        {/* Top row: copy + site preview */}
        <div className="grid lg:grid-cols-2 gap-6 md:gap-8 items-start">
          {/* Hero */}
          <div className="max-w-xl">
            <p className="text-caption tracking-[0.25em] uppercase mb-5 text-[var(--color-olive)]">
              {c.eyebrow}
            </p>
            <h1 className="text-display font-bamba-bold leading-[0.9] mb-4 whitespace-pre-line">
              {c.headline}
            </h1>
            <p className="text-body max-w-xl text-[color-mix(in_oklab,var(--color-dark-brown)_72%,transparent)] text-sm md:text-base">
              {c.body}
            </p>
            <a
              href="/"
              className="inline-flex items-center justify-center mt-6 bg-[var(--color-dark-brown)] text-[var(--color-beige)] font-bamba-bold tracking-[0.18em] text-[11px] md:text-xs px-7 py-2.5 rounded-xl border border-[color-mix(in_oklab,var(--color-dark-brown)_25%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-dark-brown)_92%,black)] transition-all duration-200 uppercase"
            >
              {lang === 'es' ? 'Ir al sitio principal' : 'Go to the main site'}
            </a>
          </div>

          {/* Embedded home preview */}
          <div className="w-full h-full">
            <div className="w-full rounded-2xl border border-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)] bg-[color-mix(in_oklab,var(--color-white)_55%,transparent)] overflow-hidden">
              <div className="relative w-full bg-[color-mix(in_oklab,var(--color-dark-brown)_6%,transparent)] aspect-[16/9]">
                <iframe
                  src="/"
                  title={lang === 'es' ? 'Vista previa del sitio' : 'Site preview'}
                  className="absolute inset-0 w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Cards grid */}
        <div className="grid lg:grid-cols-5 gap-6 overflow-hidden">

          {/* Calendar card — takes 3/5 */}
          <div className="lg:col-span-3 bg-[color-mix(in_oklab,var(--color-white)_60%,transparent)] backdrop-blur-xl border border-[color-mix(in_oklab,var(--color-dark-brown)_14%,transparent)] rounded-2xl p-6 md:p-7 flex flex-col gap-5">
            <div>
              <h2 className="text-heading font-bamba-bold mb-1">{c.schedule_heading}</h2>
              <p className="text-body text-[color-mix(in_oklab,var(--color-dark-brown)_72%,transparent)]">{c.schedule_sub}</p>
            </div>
            <a
              href="https://calendar.superhuman.com/book/11SzDH014YHRqde4eC/p6xhG"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center justify-center bg-[var(--color-olive)] text-[var(--color-white)] font-bamba-bold tracking-[0.16em] text-xs md:text-sm px-7 py-3 rounded-xl hover:bg-[color-mix(in_oklab,var(--color-olive)_88%,black)] transition-all duration-200 uppercase"
            >
              {lang === 'es' ? 'Abrir calendario y reservar 15 minutos' : 'Open calendar & book 15 minutes'}
            </a>
            <p className="text-caption text-[color-mix(in_oklab,var(--color-dark-brown)_55%,transparent)]">
              {lang === 'es'
                ? 'Se abrirá en una nueva pestaña.'
                : 'Opens in a new tab.'}
            </p>
          </div>

          {/* Divider + Loom card — takes 2/5 */}
          <div className="lg:col-span-2 flex flex-col gap-6">

            {/* "or" divider on mobile */}
            <div className="flex items-center gap-4 lg:hidden">
              <div className="flex-1 h-px bg-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)]" />
              <span className="text-[color-mix(in_oklab,var(--color-dark-brown)_55%,transparent)] font-switzer text-sm">{c.or}</span>
              <div className="flex-1 h-px bg-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)]" />
            </div>

            <div className="bg-[color-mix(in_oklab,var(--color-white)_60%,transparent)] backdrop-blur-xl border border-[color-mix(in_oklab,var(--color-dark-brown)_14%,transparent)] rounded-2xl p-6 md:p-7 flex flex-col gap-6 flex-1">
              {/* Loom logo mark */}
              <div className="w-12 h-12 rounded-xl bg-[color-mix(in_oklab,var(--color-dark-brown)_6%,transparent)] border border-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)] flex items-center justify-center flex-shrink-0">
                <svg width="28" height="28" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="28" cy="28" r="12" fill="white" />
                  <circle cx="28" cy="28" r="4" fill="#625DF5" />
                  <circle cx="28" cy="13" r="3.5" fill="white" />
                  <circle cx="41" cy="28" r="3.5" fill="white" />
                  <circle cx="28" cy="43" r="3.5" fill="white" />
                  <circle cx="15" cy="28" r="3.5" fill="white" />
                  <circle cx="37.8" cy="18.2" r="3" fill="white" />
                  <circle cx="37.8" cy="37.8" r="3" fill="white" />
                  <circle cx="18.2" cy="37.8" r="3" fill="white" />
                  <circle cx="18.2" cy="18.2" r="3" fill="white" />
                </svg>
              </div>

              <div className="flex-1">
                <h2 className="font-bamba-bold text-2xl md:text-3xl mb-2">{c.loom_heading}</h2>
                <p className="text-[color-mix(in_oklab,var(--color-dark-brown)_72%,transparent)] font-switzer text-sm leading-relaxed">{c.loom_sub}</p>
              </div>

              <a
                href="https://www.loom.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between w-full bg-[color-mix(in_oklab,var(--color-dark-brown)_6%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-dark-brown)_10%,transparent)] text-[var(--color-dark-brown)] font-bamba-bold tracking-[0.14em] text-xs md:text-sm py-3 px-5 rounded-xl transition-all duration-200 uppercase"
              >
                <span>{c.loom_cta}</span>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </a>

              {/* "or" vertical — desktop only */}
              <div className="hidden lg:flex items-center gap-4 my-2">
                <div className="flex-1 h-px bg-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)]" />
                <span className="text-[color-mix(in_oklab,var(--color-dark-brown)_55%,transparent)] font-switzer text-xs">{c.or}</span>
                <div className="flex-1 h-px bg-[color-mix(in_oklab,var(--color-dark-brown)_18%,transparent)]" />
              </div>

              {/* Subtle nudge */}
              <p className="hidden lg:block text-[color-mix(in_oklab,var(--color-dark-brown)_42%,transparent)] font-switzer text-xs text-center leading-relaxed">
                ← {lang === 'es' ? 'Agenda directamente en el calendario' : 'Book directly in the calendar on the left'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
