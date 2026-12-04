import Logo from './Logo';
import HeroArt from './illustrations/HeroArt';

// Auth page shell: single light column, vertically centered. The brand
// illustration sits in the background like a faded picture; the brand mark
// lives in the top-left corner.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-[#fafafa] px-6 pt-8 pb-[160px] sm:pt-12 sm:pb-12">
      {/* Background illustration - visible like a picture, but soft enough
          to stay behind the form. Scales with the viewport; the extra bottom
          padding on phones keeps the form from covering it. */}
      <div
        className="pointer-events-none absolute -right-6 bottom-[-32px] h-[clamp(180px,60vw,420px)] w-[clamp(180px,60vw,420px)] rotate-[8deg] opacity-[0.5] sm:-right-10 sm:bottom-[-36px] sm:h-[420px] sm:w-[420px]"
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 70% 70% at 50% 50%, black 55%, transparent 100%)',
          maskImage:
            'radial-gradient(ellipse 70% 70% at 50% 50%, black 55%, transparent 100%)',
        }}
      >
        <HeroArt className="h-full w-full text-zinc-900" />
      </div>
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-zinc-200/40 blur-3xl" />

      {/* Brand mark, top-left */}
      <div className="relative">
        <div className="flex items-center gap-2.5">
          <Logo className="h-9 w-9" />
          <span className="text-lg font-bold tracking-tight text-zinc-900">LifeNote</span>
        </div>
        <p className="mt-1.5 text-xs text-zinc-400">
          Turn material into tasks.
        </p>
      </div>

      {/* Content column */}
      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-6 sm:py-12">
        <h1 className="text-center text-2xl font-bold tracking-tight text-zinc-900">
          {title}
        </h1>
        <p className="mt-1.5 text-center text-sm text-zinc-500">{subtitle}</p>

        <div className="mt-6 rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-7">
          {children}
        </div>

        {footer && <div className="mt-6 text-center text-sm text-zinc-500">{footer}</div>}

        <p className="mt-6 text-center text-xs text-zinc-400 sm:mt-10">
          Nothing is saved until you review and confirm it.
        </p>
      </div>
    </div>
  );
}
