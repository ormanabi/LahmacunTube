import Link from "next/link";

/** The Lahmacun logo and two-tone wordmark: "Lahmacun" in terracotta, "Tube" in the text color. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="LahmacunTube home"
      className="flex h-14 items-center gap-1.5 pl-4 pr-3"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/lahmacun-logo.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 object-contain" />
      <span className="text-[20px] font-bold leading-none tracking-[-0.8px] text-text">
        <span className="text-[var(--logo-word)]">Lahmacun</span>Tube
      </span>
    </Link>
  );
}
