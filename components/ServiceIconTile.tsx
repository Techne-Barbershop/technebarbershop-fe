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
// Boxless by design: just the icon, no background or border.
export default function ServiceIconTile({
  name,
  categoryName,
  variant = "row",
  className,
}: ServiceIconTileProps) {
  const icon = iconForService(name, categoryName);

  if (variant === "detail") {
    return (
      <div className={cn("flex items-center justify-center py-6", className)}>
        <Icon name={icon} aria-hidden className="h-16 w-16 text-ink" />
      </div>
    );
  }

  return (
    <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center", className)}>
      <Icon name={icon} aria-hidden className="h-7 w-7 text-ink" />
    </div>
  );
}
