"use client";

import { Truck, Store, MapPin, AlertCircle } from "lucide-react";
import { VendorDeliveryOption, VendorDeliverySelection } from "@/types/checkout";
import { formatNaira } from "@/lib/utils";
import { cn } from "@/lib/utils";

const METHOD_ICONS = {
  campus_delivery: Truck,
  campus_pickup: MapPin,
  vendor_pickup: Store,
} as const;

interface DeliveryOptionsProps {
  vendorId: string;
  options: VendorDeliveryOption[];
  selected: VendorDeliverySelection | null;
  onSelect: (vendorId: string, option: VendorDeliveryOption) => void;
}

export function DeliveryOptions({ vendorId, options, selected, onSelect }: DeliveryOptionsProps) {
  const door = options.find((o) => o.method === "campus_delivery");
  const pickups = options.filter((o) => o.method !== "campus_delivery");
  const collecting = selected?.method !== "campus_delivery";
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Delivery method</legend>
      <div className="grid grid-cols-2 border-b border-kampmax-border">
        {[pickups.find((o) => o.state === "available") ?? pickups[0], door].map((option, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={collecting === (i === 0)}
            disabled={!option || option.state !== "available"}
            onClick={() => option && !(i === 0 && collecting) && onSelect(vendorId, option)}
            className="border-b-2 border-transparent py-3 text-sm font-semibold aria-pressed:border-kampmax-blue aria-pressed:text-kampmax-blue disabled:opacity-40"
          >
            {i === 0 ? "Pickup Station" : "Door Delivery"}
          </button>
        ))}
      </div>
      {!selected ? (
        <p role="alert">These items have no shared pickup or delivery option. Try ordering them separately.</p>
      ) : !collecting && door ? (
        <p className="py-2 text-sm">
          {door.estimatedDelivery} - {door.fee ? formatNaira(door.fee) : "Free"}
        </p>
      ) : (
        pickups.map((opt) => {
          const Icon = METHOD_ICONS[opt.method] || Truck;
          const isSelected = selected?.optionId === opt.id;
          const disabled = opt.state === "unavailable";
          return (
            <label
              key={opt.id}
              className={cn(
                "flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors",
                isSelected && !disabled
                  ? "border-kampmax-blue bg-kampmax-blue/5"
                  : "border-kampmax-border hover:border-kampmax-blue/40",
                disabled && "opacity-50 cursor-not-allowed",
              )}
            >
              <input
                type="radio"
                name={`delivery-${vendorId}`}
                value={opt.id}
                checked={isSelected}
                disabled={disabled}
                onChange={() => onSelect(vendorId, opt)}
                className="h-4 w-4 text-kampmax-blue focus:ring-kampmax-blue/30 accent-kampmax-blue"
              />
              <Icon className="h-4 w-4 text-kampmax-blue shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-kampmax-text">{opt.label}</p>
                {(disabled ? opt.message : opt.estimatedDelivery) && (
                  <p className="text-[11px] text-kampmax-text-secondary">
                    {disabled ? opt.message : opt.estimatedDelivery}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {disabled && <AlertCircle className="h-4 w-4 text-kampmax-error" />}
                <span
                  className={cn(
                    "text-sm font-semibold tabular-nums",
                    opt.fee === 0 ? "text-kampmax-success" : "text-kampmax-navy",
                  )}
                >
                  {opt.fee === 0 ? "Free" : formatNaira(opt.fee)}
                </span>
              </div>
            </label>
          );
        })
      )}
    </fieldset>
  );
}
