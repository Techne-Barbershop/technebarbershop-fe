"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BackButton from "@/components/BackButton";
import CheckoutCart from "@/components/CheckoutCart";
import { PrimaryButton, SecondaryButton } from "@/components/Buttons";
import { Icon } from "@/components/icons";
import ImagePlaceholder from "@/components/ImagePlaceholder";
import ServiceIconTile from "@/components/ServiceIconTile";
import { useBooking } from "@/context/BookingContext";
import { formatDuration, formatPrice } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { Category, Service } from "@/lib/types/admin";
import { api, resolveImageUrl } from "@/lib/api";

export default function ServiceSelectionPage() {
  const router = useRouter();
  const { state, dispatch } = useBooking();
  const [selected, setSelected] = useState<Service | null>(null);

  const selectedServices = state.services as any as Service[]; // Cast because BookingState still uses the old Service type, we'll fix it later or just cast it
  const selectedIds = useMemo(
    () => new Set(selectedServices.map((service) => service.service_id)),
    [selectedServices],
  );

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: { categories: Category[] } }>("/api/categories")
      .then((res) => {
        setCategories(res.data.categories || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!selected) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selected]);

  const isSelected = (service: Service) => selectedIds.has(service.service_id);

  const toggleService = (service: Service) => {
    if (isSelected(service)) {
      dispatch({
        type: "SET_SERVICES",
        payload: selectedServices.filter((item) => item.service_id !== service.service_id) as any,
      });
    } else {
      dispatch({
        type: "SET_SERVICES",
        payload: [
          ...selectedServices.filter(
            (item) => item.category_id !== service.category_id,
          ),
          service,
        ] as any,
      });
    }
  };

  const removeService = (id: string) => {
    dispatch({
      type: "SET_SERVICES",
      payload: selectedServices.filter((item) => item.service_id !== id) as any,
    });
  };

  const getCategory = (categoryId: string): Category | undefined =>
    categories.find((category) => category.category_id === categoryId);

  return (
    <div>
      <div className="flex items-center gap-4">
        <BackButton href="/" />
        <div>
          <h1 className="text-[22px] font-bold text-ink">Choose Service</h1>
          <p className="text-[13px] text-graphite">
            Pick one service from each category you want.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col pb-24">
        {loading && <p className="text-center text-sm text-gray-500 mt-10">Memuat layanan...</p>}
        {error && <p className="text-center text-sm text-red-500 mt-10">{error}</p>}
        {categories.map((category) => (
          <section key={category.category_id} className="mt-7 first:mt-0">
            {category.image_url ? (
              <img src={resolveImageUrl(category.image_url)} alt={category.name} className="aspect-[16/6] w-full rounded-2xl object-cover border border-line" />
            ) : (
              <ImagePlaceholder
                icon="scissors"
                label={category.name}
                className="aspect-[16/6] w-full rounded-2xl border border-line"
                iconClassName="h-10 w-10"
              />
            )}
            <h2 className="mt-4 border-b border-line pb-2.5 text-[15px] font-bold tracking-wide text-ink uppercase">
              {category.name}
            </h2>
            <div className="divide-y divide-fog">
              {(category.services ?? []).map((service) => {
                const picked = isSelected(service);
                return (
                  <div
                    key={service.service_id}
                    onClick={() => toggleService(service)}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-2 -mx-2 py-3.5 transition hover:bg-mist/60 active:bg-mist"
                  >
                    {service.image_url ? (
                      <img
                        src={resolveImageUrl(service.image_url)}
                        alt={service.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-line object-cover"
                      />
                    ) : (
                      <ServiceIconTile name={service.name} categoryName={category.name} variant="row" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold text-ink">
                        {service.name}
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-graphite">
                        {formatDuration(service.duration_minutes)}
                        <span className="mx-1.5 text-line">·</span>
                        <span className="font-semibold text-ink">
                          {formatPrice(parseFloat(service.price))}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(service);
                        }}
                        className="mt-1 py-1 text-[12px] font-medium text-graphite underline underline-offset-2 transition hover:text-ink"
                      >
                        View Detail
                      </button>
                    </div>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      aria-label={`${picked ? "Deselect" : "Select"} ${service.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleService(service);
                      }}
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95",
                        picked
                          ? "border-ink bg-ink text-paper"
                          : "border-line text-transparent",
                      )}
                    >
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div
            className="animate-fade-in absolute inset-0 bg-black/50"
            onClick={() => setSelected(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selected.name}
            className="animate-sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl bg-paper"
          >
            <div className="no-scrollbar overflow-y-auto px-5 pt-3 pb-40">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-line" />

              {selected.image_url ? (
                <img
                  src={resolveImageUrl(selected.image_url)}
                  alt={selected.name}
                  className="mt-3 aspect-square max-h-56 w-full rounded-2xl border border-line object-cover"
                />
              ) : (
                <ServiceIconTile
                  name={selected.name}
                  categoryName={getCategory(selected.category_id)?.name}
                  variant="detail"
                  className="mt-3"
                />
              )}

              <h2 className="mt-4 text-[22px] font-bold text-ink">
                {selected.name}
              </h2>
              <p className="mt-1 text-[13px] text-graphite">
                {formatDuration(selected.duration_minutes)} ·{" "}
                {formatPrice(parseFloat(selected.price))}
              </p>

              <div className="mt-5">
                <h3 className="text-[13px] font-bold tracking-[0.15em] text-ink">
                  SERVICE INFO
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-graphite">
                  {selected.description}
                </p>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 rounded-b-3xl bg-paper px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)]">
              <div className="flex flex-col gap-2.5">
                {isSelected(selected) ? (
                  <SecondaryButton
                    onClick={() => {
                      toggleService(selected);
                      setSelected(null);
                    }}
                  >
                    Hapus dari Pilihan
                  </SecondaryButton>
                ) : (
                  <PrimaryButton
                    onClick={() => {
                      toggleService(selected);
                      setSelected(null);
                    }}
                  >
                    Pilih Layanan
                  </PrimaryButton>
                )}
                <SecondaryButton onClick={() => setSelected(null)}>
                  Close
                </SecondaryButton>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <CheckoutCart
        items={selectedServices}
        onRemove={removeService}
        onNext={() => router.push("/book/artists")}
      />
    </div>
  );
}
