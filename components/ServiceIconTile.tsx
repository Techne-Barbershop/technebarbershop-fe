import { Icon } from "@/components/icons";
import { iconForService } from "@/lib/utils/serviceIcon";
import { cn } from "@/lib/utils/cn";

type ServiceIconTileProps = {
  name: string;
  categoryName?: string;
  variant?: "row" | "detail";
  className?: string;
};

// Replaces service photos in the customer menu with barbershop symbols.
export default function ServiceIconTile({
  name,
  categoryName,
  variant = "row",
  className,
}: ServiceIconTileProps) {
  const icon = iconForService(name, categoryName);

  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center border border-line bg-mist",
        variant === "row" ? "h-12 w-12 rounded-xl" : "aspect-square w-full rounded-2xl",
        className
      )}
    >
      <Icon
        name={icon}
        className={variant === "row" ? "h-6 w-6 text-ink" : "h-10 w-10 text-ink"}
      />
    </div>
  );
}
