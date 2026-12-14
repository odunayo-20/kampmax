"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import { canAdminPerform } from "@/lib/admin/permissions";
import { useDeliveryChange, useDeliveryZones } from "@/hooks/admin/use-admin-delivery";
import { campusService } from "@/services/admin";
import { deliveryService } from "@/services/admin/delivery.api";
import type { DeliveryZone } from "@/types/delivery";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { BUTTON_PLAIN, BUTTON_PRIMARY, Card, Field, INPUT, Problem, TextField, messageOf } from "./fields";

interface ZoneForm {
  campusId: string;
  name: string;
  lat: string;
  lng: string;
  radius: string;
}

const BLANK: ZoneForm = { campusId: "", name: "", lat: "", lng: "", radius: "3" };

function problems(f: ZoneForm): Partial<Record<keyof ZoneForm, string>> {
  const p: Partial<Record<keyof ZoneForm, string>> = {};
  if (!f.campusId) p.campusId = "Choose a campus";
  if (!f.name.trim()) p.name = "Give the zone a name";
  const lat = Number(f.lat);
  const lng = Number(f.lng);
  if (f.lat.trim() === "" || !(lat >= -90 && lat <= 90)) p.lat = "Latitude, between -90 and 90";
  if (f.lng.trim() === "" || !(lng >= -180 && lng <= 180)) p.lng = "Longitude, between -180 and 180";
  const r = Number(f.radius);
  if (!(r >= 0.1 && r <= 100)) p.radius = "Between 0.1 and 100 km";
  return p;
}

/** Where delivery is offered. Outside every active zone a buyer can still pick up but is not quoted a delivery fee. */
export function ZonesPanel() {
  const { admin } = useAdminSession();
  const canManage = !!admin && canAdminPerform(admin, "delivery", "manage");
  const [campusId, setCampusId] = useState("");
  const campuses = useQuery({ queryKey: ["admin", "delivery", "campus-options"], queryFn: () => campusService.list() });
  const zones = useDeliveryZones(campusId || undefined);
  const create = useDeliveryChange((f: ZoneForm) =>
    deliveryService.createZone({ campusId: f.campusId, name: f.name.trim(), centerLatitude: Number(f.lat), centerLongitude: Number(f.lng), radiusKm: Number(f.radius), isActive: true })
  );
  const update = useDeliveryChange((v: { id: string; patch: Partial<Omit<DeliveryZone, "id" | "campusId">> }) => deliveryService.updateZone(v.id, v.patch));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<ZoneForm>(BLANK);
  const [shown, setShown] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const names = new Map((campuses.data ?? []).map((c) => [c.id, c.name]));
  const found = problems(form);
  const set = (k: keyof ZoneForm) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  function open(zone?: DeliveryZone) {
    setShown(false);
    setMessage(null);
    setEditing(zone ? zone.id : "new");
    setForm(zone ? { campusId: zone.campusId, name: zone.name, lat: String(zone.centerLatitude), lng: String(zone.centerLongitude), radius: String(zone.radiusKm) } : { ...BLANK, campusId });
  }

  async function save() {
    setShown(true);
    setMessage(null);
    if (Object.keys(found).length > 0) return;
    try {
      if (editing === "new") await create.mutateAsync(form);
      else if (editing) await update.mutateAsync({ id: editing, patch: { name: form.name.trim(), centerLatitude: Number(form.lat), centerLongitude: Number(form.lng), radiusKm: Number(form.radius) } });
      setEditing(null);
    } catch (err) {
      setMessage(messageOf(err));
    }
  }

  return (
    <div className="space-y-4">
      <Card title="Delivery zones" hint="A zone is a circle on the map. A buyer whose address is inside an active zone can be quoted a delivery fee; outside, only pickup is offered.">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <Field id="zone-campus" label="Campus">
              <select id="zone-campus" className={INPUT} value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                <option value="">All campuses</option>
                {(campuses.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {canManage && (
            <button className={BUTTON_PRIMARY} onClick={() => open()}>
              Add a zone
            </button>
          )}
        </div>
      </Card>

      {editing && (
        <Card title={editing === "new" ? "Add a zone" : "Edit zone"}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field id="zf-campus" label="Campus" error={shown ? found.campusId : undefined}>
              <select id="zf-campus" className={INPUT} disabled={editing !== "new"} value={form.campusId} onChange={(e) => set("campusId")(e.target.value)}>
                <option value="">Choose a campus</option>
                {(campuses.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <TextField id="zf-name" label="Name" value={form.name} onChange={set("name")} error={shown ? found.name : undefined} hint="e.g. Main campus and hostels" />
            <TextField id="zf-lat" label="Centre latitude" inputMode="decimal" value={form.lat} onChange={set("lat")} error={shown ? found.lat : undefined} hint="Right-click the centre in a map app and copy the numbers." />
            <TextField id="zf-lng" label="Centre longitude" inputMode="decimal" value={form.lng} onChange={set("lng")} error={shown ? found.lng : undefined} />
            <TextField id="zf-radius" label="Radius (km)" inputMode="decimal" value={form.radius} onChange={set("radius")} error={shown ? found.radius : undefined} />
          </div>
          <Problem message={message} />
          <div className="mt-4 flex gap-2">
            <button className={BUTTON_PRIMARY} disabled={create.isPending || update.isPending} onClick={() => void save()}>
              Save zone
            </button>
            <button className={BUTTON_PLAIN} onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </Card>
      )}

      {zones.isPending ? (
        <LoadingSkeleton />
      ) : zones.isError ? (
        <ErrorState onRetry={() => void zones.refetch()} />
      ) : zones.data.length === 0 ? (
        <EmptyState title="No zones yet" message="Until a campus has an active zone, delivery is not offered there and buyers can only pick up." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-kampmax-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-kampmax-muted/50 text-xs text-kampmax-text-secondary">
              <tr>
                <th className="px-3 py-2">Zone</th>
                <th className="px-3 py-2">Campus</th>
                <th className="px-3 py-2">Centre</th>
                <th className="px-3 py-2">Radius</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {zones.data.map((z) => (
                <tr key={z.id} className="border-t border-kampmax-border">
                  <td className="px-3 py-2 font-medium">{z.name}</td>
                  <td className="px-3 py-2">{names.get(z.campusId) ?? "—"}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {z.centerLatitude.toFixed(4)}, {z.centerLongitude.toFixed(4)}
                  </td>
                  <td className="px-3 py-2">{z.radiusKm} km</td>
                  <td className="px-3 py-2">
                    <StatusBadge variant={z.isActive ? "success" : "neutral"} label={z.isActive ? "Active" : "Off"} />
                  </td>
                  <td className="px-3 py-2 text-right">
                    {canManage && (
                      <div className="flex justify-end gap-2">
                        <button className={BUTTON_PLAIN} onClick={() => open(z)}>
                          Edit
                        </button>
                        <button className={BUTTON_PLAIN} disabled={update.isPending} onClick={() => update.mutate({ id: z.id, patch: { isActive: !z.isActive } })}>
                          {z.isActive ? "Turn off" : "Turn on"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Problem message={update.isError ? messageOf(update.error) : null} />
    </div>
  );
}
