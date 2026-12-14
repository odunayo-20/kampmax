"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { canAdminPerform } from "@/lib/admin/permissions";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import {
  PRICING_LABEL,
  koboToNaira,
  nairaField,
  nairaToKobo,
  previewFeeKobo,
  settingsProblems,
  settingsToForm,
  settingsToPatch,
  type SettingsForm,
} from "@/lib/admin/delivery";
import { useCampusPricing, useDeliveryChange, useDeliverySettings } from "@/hooks/admin/use-admin-delivery";
import { campusService } from "@/services/admin";
import { deliveryService } from "@/services/admin/delivery.api";
import type { CampusPricing, PricingMethod } from "@/types/delivery";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { BUTTON_PLAIN, BUTTON_PRIMARY, Card, Field, INPUT, Problem, TextField, Toggle, messageOf } from "./fields";

export function PricingPanel() {
  const settings = useDeliverySettings();
  if (settings.isPending) return <LoadingSkeleton />;
  if (settings.isError) return <ErrorState onRetry={() => void settings.refetch()} />;
  return (
    <div className="space-y-4">
      <PlatformPricing initial={settingsToForm(settings.data)} updatedAt={settings.data.updatedAt} />
      <CampusOverrides />
    </div>
  );
}

function PlatformPricing({ initial, updatedAt }: { initial: SettingsForm; updatedAt: string }) {
  const { admin } = useAdminSession();
  const canManage = !!admin && canAdminPerform(admin, "delivery", "manage");
  const [form, setForm] = useState(initial);
  const [shown, setShown] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [km, setKm] = useState("3");
  const save = useDeliveryChange((patch: ReturnType<typeof settingsToPatch>) => deliveryService.saveSettings(patch));

  // A save (here or elsewhere) brings fresh numbers: start the form from them.
  useEffect(() => setForm(initial), [initial, updatedAt]);

  const set = <K extends keyof SettingsForm>(key: K) => (value: SettingsForm[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const problems = settingsProblems(form);
  const valid = Object.keys(problems).length === 0;
  const e = (k: keyof SettingsForm) => (shown ? problems[k] : undefined);
  const patch = valid ? settingsToPatch(form) : null;
  const distance = Number(km);
  const example = patch && distance >= 0 ? previewFeeKobo(distance, patch) : null;
  const turningOn = form.purchaseFlowEnabled && !initial.purchaseFlowEnabled;

  async function submit() {
    setShown(true);
    setMessage(null);
    if (!patch) return;
    try {
      await save.mutateAsync(patch);
      setSaved(true);
    } catch (err) {
      setMessage(messageOf(err));
    }
  }

  return (
    <Card title="Platform pricing" hint="What delivery costs everywhere, unless a campus has its own numbers below. Amounts are in naira.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field id="pricing-method" label="How delivery is priced" hint="One method at a time. Old and new fees are never added together.">
          <select id="pricing-method" className={INPUT} disabled={!canManage} value={form.pricingMethod} onChange={(ev) => set("pricingMethod")(ev.target.value as PricingMethod)}>
            {(Object.keys(PRICING_LABEL) as PricingMethod[]).map((m) => (
              <option key={m} value={m}>
                {PRICING_LABEL[m]}
              </option>
            ))}
          </select>
        </Field>
        <div />
        <TextField id="base" label="Base fee (₦)" inputMode="decimal" disabled={!canManage} value={form.baseFee} onChange={set("baseFee")} error={e("baseFee")} />
        <TextField id="perkm" label="Per kilometre (₦)" inputMode="decimal" disabled={!canManage} value={form.perKm} onChange={set("perKm")} error={e("perKm")} />
        <TextField id="min" label="Lowest fee (₦)" inputMode="decimal" disabled={!canManage} value={form.minFee} onChange={set("minFee")} error={e("minFee")} />
        <TextField id="max" label="Highest fee (₦)" inputMode="decimal" disabled={!canManage} value={form.maxFee} onChange={set("maxFee")} error={e("maxFee")} />
        <TextField id="step" label="Round to the nearest (₦)" inputMode="decimal" disabled={!canManage} value={form.roundingStep} onChange={set("roundingStep")} error={e("roundingStep")} hint="Half rounds up. 10 means fees end in 0." />
        <TextField id="road" label="Road factor" inputMode="decimal" disabled={!canManage} value={form.roadFactor} onChange={set("roadFactor")} error={e("roadFactor")} hint="Used when no road routing is available: straight line × this. Those distances are shown as estimated." />
        <TextField id="ttl" label="A quote stays valid for (minutes)" inputMode="numeric" disabled={!canManage} value={form.quoteTtlMinutes} onChange={set("quoteTtlMinutes")} error={e("quoteTtlMinutes")} />
        <div />
        <TextField id="pct" label="Ask the buyer again when the fee rises by more than (%)" inputMode="decimal" disabled={!canManage} value={form.approvalIncreasePercent} onChange={set("approvalIncreasePercent")} error={e("approvalIncreasePercent")} />
        <TextField id="inc" label="…or by more than (₦)" inputMode="decimal" disabled={!canManage} value={form.approvalIncreaseFee} onChange={set("approvalIncreaseFee")} error={e("approvalIncreaseFee")} hint="Either limit is enough. A lower fee is applied without asking." />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Toggle id="pickup" label="Pickup" hint="Buyers may collect from the seller." checked={form.selfPickupEnabled} disabled={!canManage} onChange={set("selfPickupEnabled")} />
        <Toggle id="vendor" label="Seller delivers" hint="Sellers deliver to the buyer themselves." checked={form.vendorDeliveryEnabled} disabled={!canManage} onChange={set("vendorDeliveryEnabled")} />
        <Toggle
          id="flow"
          label="Use the new checkout (shipments and distance fees)"
          hint="Off keeps checkout exactly as it was. Turn on only after the delivery tables are in place."
          checked={form.purchaseFlowEnabled}
          disabled={!canManage}
          onChange={set("purchaseFlowEnabled")}
        />
        <p className="rounded-md border border-kampmax-border p-3 text-xs text-kampmax-text-secondary">Kampmax riders: not available yet, so they are off and can't be switched on here.</p>
      </div>

      {patch && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md bg-kampmax-muted/50 p-3 text-sm">
          <span>A</span>
          <input aria-label="Try a distance in km" className="h-8 w-16 rounded-md border border-kampmax-border bg-white px-2 text-sm" inputMode="decimal" value={km} onChange={(ev) => setKm(ev.target.value)} />
          <span>km delivery would cost</span>
          <strong>{example == null ? "—" : koboToNaira(example)}</strong>
          <span className="text-kampmax-text-secondary">with these numbers{form.pricingMethod === "legacy_flat" ? " (not used while the seller's own fee is chosen)" : ""}.</span>
        </div>
      )}

      {turningOn && <p className="mt-3 text-sm text-amber-700">Turning this on changes checkout for every buyer straight away.</p>}
      <Problem message={message} />
      {canManage ? (
        <div className="mt-4 flex items-center gap-3">
          <button className={BUTTON_PRIMARY} disabled={save.isPending} onClick={() => void submit()}>
            {save.isPending ? "Saving…" : "Save pricing"}
          </button>
          {saved && <span className="text-sm text-kampmax-success">Saved.</span>}
        </div>
      ) : (
        <p className="mt-4 text-sm text-kampmax-text-secondary">You can see these numbers but not change them.</p>
      )}
    </Card>
  );
}

function CampusOverrides() {
  const { admin } = useAdminSession();
  const canManage = !!admin && canAdminPerform(admin, "delivery", "manage");
  const campuses = useQuery({ queryKey: ["admin", "delivery", "campus-options"], queryFn: () => campusService.list() });
  const overrides = useCampusPricing();
  const [campusId, setCampusId] = useState("");
  const current = overrides.data?.find((o) => o.campusId === campusId);
  const save = useDeliveryChange((v: { campusId: string; input: Omit<CampusPricing, "campusId"> }) => deliveryService.saveCampusPricing(v.campusId, v.input));
  const remove = useDeliveryChange((id: string) => deliveryService.removeCampusPricing(id));
  const [fields, setFields] = useState({ base: "", perKm: "", min: "", max: "" });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setMessage(null);
    setFields({ base: nairaField(current?.baseFeeKobo), perKm: nairaField(current?.perKmKobo), min: nairaField(current?.minFeeKobo), max: nairaField(current?.maxFeeKobo) });
  }, [campusId, current]);

  const parsed = { base: nairaToKobo(fields.base), perKm: nairaToKobo(fields.perKm), min: nairaToKobo(fields.min), max: nairaToKobo(fields.max) };
  const bad = Object.values(parsed).some((v) => v === undefined);

  async function submit() {
    if (bad) {
      setMessage("Amounts are in naira, e.g. 500. Leave a box empty to use the platform number.");
      return;
    }
    setMessage(null);
    try {
      await save.mutateAsync({
        campusId,
        input: { baseFeeKobo: parsed.base ?? null, perKmKobo: parsed.perKm ?? null, minFeeKobo: parsed.min ?? null, maxFeeKobo: parsed.max ?? null, isActive: true },
      });
    } catch (err) {
      setMessage(messageOf(err));
    }
  }

  return (
    <Card title="Campus overrides" hint="A campus can charge differently. An empty box uses the platform number above.">
      <div className="max-w-sm">
        <Field id="ov-campus" label="Campus">
          <select id="ov-campus" className={INPUT} value={campusId} onChange={(ev) => setCampusId(ev.target.value)}>
            <option value="">Choose a campus</option>
            {(campuses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {overrides.data?.some((o) => o.campusId === c.id) ? " (has overrides)" : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {campusId && (
        <>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <TextField id="ov-base" label="Base fee (₦)" inputMode="decimal" disabled={!canManage} value={fields.base} onChange={(v) => setFields((f) => ({ ...f, base: v }))} />
            <TextField id="ov-km" label="Per kilometre (₦)" inputMode="decimal" disabled={!canManage} value={fields.perKm} onChange={(v) => setFields((f) => ({ ...f, perKm: v }))} />
            <TextField id="ov-min" label="Lowest fee (₦)" inputMode="decimal" disabled={!canManage} value={fields.min} onChange={(v) => setFields((f) => ({ ...f, min: v }))} />
            <TextField id="ov-max" label="Highest fee (₦)" inputMode="decimal" disabled={!canManage} value={fields.max} onChange={(v) => setFields((f) => ({ ...f, max: v }))} />
          </div>
          <Problem message={message ?? (save.isError ? messageOf(save.error) : remove.isError ? messageOf(remove.error) : null)} />
          {canManage && (
            <div className="mt-4 flex gap-2">
              <button className={BUTTON_PRIMARY} disabled={save.isPending} onClick={() => void submit()}>
                {save.isPending ? "Saving…" : "Save for this campus"}
              </button>
              {current && (
                <button className={BUTTON_PLAIN} disabled={remove.isPending} onClick={() => remove.mutate(campusId)}>
                  Use platform numbers
                </button>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
