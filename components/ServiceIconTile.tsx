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

  return <Icon name={icon} aria-hidden className={cn("h-7 w-7 shrink-0 text-ink", className)} />;
}
