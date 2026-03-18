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
    headline: 'Help Shape\nThis Experience',
    body: 'Cuatro Ciénegas is one of Earth\'s most biodiverse and ancient places — we\'re building an immersive digital story to bring it to the world. We\'re looking for feedback on usability: what\'s working, what\'s confusing, and what could be better.',
    schedule_heading: 'Join a live session',
    schedule_sub: 'Book 30 minutes with us. We\'ll walk through the site together and take notes in real time.',
    loom_heading: 'Record yourself on Loom',
    loom_sub: 'Prefer async? Record a short video of yourself exploring the site at your own pace and send it our way.',
    loom_cta: 'Open Loom & Record',
    or: 'or',
  },
  es: {
    meta_title: 'Comparte tu Opinión — Cuatro Ciénegas',
    meta_description: 'Ayúdanos a crear la mejor experiencia digital para uno de los ecosistemas más extraordinarios de la Tierra.',
    eyebrow: 'Queremos escucharte',
    headline: 'Ayúdanos a Dar\nForma a Esta Experiencia',
    body: 'Cuatro Ciénegas es uno de los lugares más biodiversos y antiguos del planeta — estamos construyendo una historia digital inmersiva para compartirla con el mundo. Buscamos retroalimentación sobre usabilidad: qué funciona, qué es confuso y qué podría mejorar.',
    schedule_heading: 'Únete a una sesión en vivo',
    schedule_sub: 'Reserva 30 minutos con nosotros. Exploraremos el sitio juntos y tomaremos notas en tiempo real.',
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
    <main className="min-h-screen bg-black text-white overflow-x-hidden">
      {/* Background radial glow */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[900px] h-[700px] rounded-full bg-[var(--color-turquoise)]/8 blur-[120px]" />
        <div className="absolute bottom-0 right-[-10%] w-[600px] h-[600px] rounded-full bg-[var(--color-pink)]/5 blur-[100px]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-24 md:py-32">

        {/* Hero */}
        <div className="max-w-2xl mb-20 md:mb-28">
          <p className="text-[var(--color-turquoise)] font-switzer text-xs tracking-[0.25em] uppercase mb-6">
            {c.eyebrow}
          </p>
          <h1 className="font-bamba-bold text-5xl md:text-7xl lg:text-8xl leading-[0.95] mb-8 whitespace-pre-line">
            {c.headline}
          </h1>
          <p className="text-white/60 font-switzer text-lg md:text-xl leading-relaxed max-w-xl">
            {c.body}
          </p>
        </div>

        {/* Cards grid */}
        <div className="grid lg:grid-cols-5 gap-6">

          {/* Calendar card — takes 3/5 */}
          <div className="lg:col-span-3 bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-3xl p-6 md:p-8 flex flex-col gap-6">
            <div>
              <h2 className="font-bamba-bold text-3xl md:text-4xl mb-2">{c.schedule_heading}</h2>
              <p className="text-white/50 font-switzer text-sm leading-relaxed">{c.schedule_sub}</p>
            </div>
            <div className="rounded-2xl overflow-hidden bg-white flex-1" style={{ minHeight: 580 }}>
              <iframe
                src="https://calendar.superhuman.com/book/11SzDH014YHRqde4eC/p6xhG"
                width="100%"
                height="580"
                style={{ border: 'none', display: 'block' }}
                title={c.schedule_heading}
                loading="lazy"
              />
            </div>
          </div>

          {/* Divider + Loom card — takes 2/5 */}
          <div className="lg:col-span-2 flex flex-col gap-6">

            {/* "or" divider on mobile */}
            <div className="flex items-center gap-4 lg:hidden">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-white/30 font-switzer text-sm">{c.or}</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <div className="bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-3xl p-6 md:p-8 flex flex-col gap-8 flex-1">
              {/* Loom logo mark */}
              <div className="w-14 h-14 rounded-2xl bg-[#625DF5]/20 border border-[#625DF5]/30 flex items-center justify-center flex-shrink-0">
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
                <h2 className="font-bamba-bold text-3xl md:text-4xl mb-3">{c.loom_heading}</h2>
                <p className="text-white/50 font-switzer text-sm leading-relaxed">{c.loom_sub}</p>
              </div>

              <a
                href="https://www.loom.com/looms/new"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between w-full bg-[#625DF5] hover:bg-[#7B77F7] text-white font-switzer font-semibold text-base md:text-lg py-4 px-6 rounded-2xl transition-all duration-200"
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
                <div className="flex-1 h-px bg-white/10" />
                <span className="text-white/30 font-switzer text-xs">{c.or}</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* Subtle nudge */}
              <p className="hidden lg:block text-white/25 font-switzer text-xs text-center leading-relaxed">
                ← {lang === 'es' ? 'Agenda directamente en el calendario' : 'Book directly in the calendar on the left'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
