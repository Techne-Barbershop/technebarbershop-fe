import type { IconName } from "@/components/icons";

// Maps service (and category) names to barbershop symbols.
// Order matters: more specific keywords first.
const KEYWORD_MAP: { keywords: string[]; icon: IconName }[] = [
  { keywords: ["shave", "cukur", "beard", "jenggot", "trim"], icon: "razor" },
  { keywords: ["cut", "potong", "gunting", "fade", "style", "hair"], icon: "scissors" },
  { keywords: ["color", "pewarna", "catok", "bleach", "highlight", "smoothing"], icon: "brush" },
  { keywords: ["spa", "massage", "pijat", "creambath", "relax", "lulur"], icon: "sparkle" },
  { keywords: ["blow", "hairdry", "poni", "curl"], icon: "wind" },
  { keywords: ["pomade", "wax", "clay", "gel"], icon: "jar" },
  { keywords: ["tonic", "tonik", "serum", "oil", "minyak", "vitamin"], icon: "bottle" },
  { keywords: ["facial", "face", "muka", "toner"], icon: "droplet" },
  { keywords: ["premium", "paket", "package", "vip", "combo"], icon: "crown" },
  { keywords: ["hot", "steam", "kompress", "towel"], icon: "flame" },
];

const FALLBACK_ICONS: IconName[] = [
  "scissors",
  "razor",
  "brush",
  "droplet",
  "wind",
  "sparkle",
  "diamond",
  "crown",
  "waves",
  "bottle",
  "jar",
  "flame",
];

function hashString(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

function matchKeywords(text: string): IconName | null {
  const haystack = text.toLowerCase();
  for (const entry of KEYWORD_MAP) {
    if (entry.keywords.some((k) => haystack.includes(k))) return entry.icon;
  }
  return null;
}

// Picks a stable symbol for a service: service-name keywords first, then
// category-name keywords, then a deterministic hash fallback so the same
// service always renders the same icon.
export function iconForService(name: string, categoryName?: string): IconName {
  return (
    matchKeywords(name) ??
    (categoryName ? matchKeywords(categoryName) : null) ??
    FALLBACK_ICONS[hashString(name) % FALLBACK_ICONS.length]
  );
}
