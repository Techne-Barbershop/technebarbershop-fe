import Image from "next/image";
import { cn } from "@/lib/utils/cn";

// Single source of truth for the Techné brand mark across the customer app.
// - default : black full lockup (icon + wordmark)
// - light   : white icon + white wordmark (for dark backgrounds)
// - compact : icon only
export default function Logo({
  light = false,
  compact = false,
  className,
}: {
  light?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <Image
        src={light ? "/brand/logo-white-icon.png" : "/brand/logo-dark-icon.png"}
        alt="Techné a Barbershop"
        width={1089}
        height={1380}
        className={cn("h-9 w-auto", className)}
      />
    );
  }

  if (light) {
    return (
      <div className={cn("flex items-center gap-2.5", className)}>
        <Image
          src="/brand/logo-white-icon.png"
          alt=""
          width={1089}
          height={1379}
          className="h-9 w-auto"
        />
        <Image
          src="/brand/logo-white-wordmark.png"
          alt="Techné a Barbershop"
          width={1762}
          height={790}
          className="h-7 w-auto"
        />
      </div>
    );
  }

  return (
    <Image
      src="/brand/logo-dark-full.png"
      alt="Techné a Barbershop"
      width={3006}
      height={1380}
      priority
      className={cn("h-9 w-auto", className)}
    />
  );
}
