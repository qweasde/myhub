import { FileTextIcon, TrendingUpIcon } from "lucide-react";
import QRCode from "qrcode";
import { exampleByKey } from "@/components/landing/examples-data";
import { Phone } from "@/components/landing/phone";

// Week of views for the analytics chip
const WEEK = [38, 52, 47, 71, 66, 94, 118];

function Sparkline() {
  const max = Math.max(...WEEK);
  const points = WEEK.map((v, i) => `${(i / (WEEK.length - 1)) * 100},${36 - (v / max) * 32}`).join(" ");
  return (
    <svg viewBox="0 0 100 40" className="h-10 w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a2c" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff5a2c" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,40 ${points} 100,40`} fill="url(#spark)" />
      <polyline points={points} fill="none" stroke="#ff5a2c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Three example pages fanned out, with glass chips for analytics, QR and the PDF resume. */
export async function HeroVisual() {
  const qr = await QRCode.toString("https://myhub.site/@vera", { type: "svg", margin: 0, color: { dark: "#0e1015", light: "#0000" } });

  return (
    <div className="relative mx-auto h-[600px] w-full max-w-[560px] sm:h-[640px]" aria-hidden>
      {/* Side phones */}
      <div className="absolute top-16 left-1/2 hidden -translate-x-[118%] -rotate-[9deg] opacity-95 sm:block">
        <Phone profile={exampleByKey("developer").profile} width={220} height={460} className="rise [--delay:0.35s]" />
      </div>
      <div className="absolute top-16 left-1/2 hidden translate-x-[18%] rotate-[9deg] opacity-95 sm:block">
        <Phone profile={exampleByKey("photographer").profile} width={220} height={460} className="rise [--delay:0.45s]" />
      </div>
      {/* Front phone */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2">
        <Phone profile={exampleByKey("designer").profile} width={258} height={540} className="rise [--delay:0.2s]" />
      </div>

      {/* Analytics */}
      <div className="float absolute bottom-2 -left-1 w-48 [--delay:0.2s] sm:bottom-0 sm:-left-6">
        <div className="glass rise relative rounded-3xl p-4 [--delay:0.6s]">
          <p className="text-xs text-ink/60">Просмотры за неделю</p>
          <p className="mt-0.5 flex items-baseline gap-2 font-display text-2xl font-medium text-ink tabular-nums">
            486
            <span className="flex items-center gap-0.5 font-sans text-xs font-medium text-[#1f7a4a]">
              <TrendingUpIcon className="size-3.5" />
              +24%
            </span>
          </p>
          <Sparkline />
        </div>
      </div>

      {/* PDF resume */}
      <div className="float absolute top-[42%] -right-1 [--delay:1.4s] [--float-duration:8s] sm:top-auto sm:-right-4 sm:bottom-16">
        <div className="glass rise relative flex items-center gap-3 rounded-2xl py-3 pr-5 pl-3 [--delay:0.75s]">
          <span className="flex size-10 items-center justify-center rounded-xl bg-signal text-white">
            <FileTextIcon className="size-5" />
          </span>
          <span className="flex flex-col">
            <span className="font-mono text-sm text-ink">resume.pdf</span>
            <span className="text-xs text-ink/60">собрано из профиля</span>
          </span>
        </div>
      </div>

      {/* QR */}
      <div className="float absolute top-2 -left-6 hidden [--delay:0.8s] [--float-duration:9s] sm:block">
        <div className="glass rise relative flex items-center gap-3 rounded-3xl p-3 pr-5 [--delay:0.9s]">
          <span
            className="block size-16 rounded-xl bg-white p-1.5 [&_svg]:size-full"
            dangerouslySetInnerHTML={{ __html: qr }}
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium text-ink">QR-код</span>
            <span className="font-mono text-xs text-ink/60">myhub.site/@vera</span>
          </span>
        </div>
      </div>
    </div>
  );
}
