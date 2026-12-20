"use client";

import { Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "@/lib/admin/nav";
import { apiClient } from "@/lib/api-client";
import {
  canCollect,
  fields,
  newStation,
  reviewLabels,
  stationKeys,
  stationPayload,
  stationStatus,
  toggleStation,
  type Station,
} from "@/lib/fulfillment";

const path = "/admin/pickup-stations";
type Row = { vendorId: string; storeName: string; station: Station };
type Product = {
  id: string;
  name: string;
  allowPickup: boolean;
  stationIds: string[];
};
type Decision = Exclude<keyof typeof reviewLabels, "pending">;
const input = "w-full rounded-lg border bg-transparent px-3 py-2 text-sm";
const button =
  "rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-100 disabled:opacity-50";
const primary =
  "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const panel = "space-y-4 rounded-xl border bg-white p-5 text-slate-900";

async function unwrap<T>(
  request: Promise<{ data: T; error: { message: string } | null }>,
) {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data;
}

function Failure({ error }: { error: Error | null }) {
  return (
    error && (
      <p role="alert" className="text-sm text-red-700">
        {error.message}
      </p>
    )
  );
}

function OfficialForm({ done }: { done: () => void }) {
  const [station, setStation] = useState(newStation);
  const [search, setSearch] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const stores = useQuery({
    queryKey: [path, "stores", search],
    queryFn: () =>
      unwrap(
        apiClient.get<{ id: string; storeName: string }[]>(
          path + "/stores?search=" + encodeURIComponent(search),
        ),
      ),
  });
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        apiClient.post(path, {
          station: stationPayload(station),
          vendorIds: ids,
        }),
      ),
    onSuccess: done,
  });
  return (
    <form
      className={panel}
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <h2 className="font-semibold">Create an official Kampmax station</h2>
      <p className="text-sm">
        This station will be approved immediately for each selected store.
        Sellers can pause collection.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {stationKeys.map((k) => (
          <label key={k} className="text-sm">
            {fields[k]}
            <input
              className={input}
              required={k === "name" || k === "address"}
              value={station[k] ?? ""}
              onChange={(e) => setStation({ ...station, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <input
        className={input}
        placeholder="Find stores by name"
        aria-label="Find stores"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="grid max-h-44 gap-2 overflow-auto sm:grid-cols-2">
        {stores.data?.map((v) => (
          <label key={v.id}>
            <input
              type="checkbox"
              checked={ids.includes(v.id)}
              onChange={() => setIds(toggleStation(ids, v.id))}
            />{" "}
            {v.storeName}
          </label>
        ))}
      </div>
      {stores.data?.length === 0 && <p>No matching stores</p>}
      <Failure error={stores.error || create.error} />
      <button
        className={primary}
        disabled={!ids.length || ids.length > 50 || create.isPending}
      >
        Create for selected stores ({ids.length}/50)
      </button>
    </form>
  );
}

function Products({
  vendorId,
  stations,
}: {
  vendorId: string;
  stations: Station[];
}) {
  const url = path + "/" + vendorId + "/products";
  const products = useQuery({
    queryKey: [url],
    queryFn: () => unwrap(apiClient.get<Product[]>(url)),
  });
  const [id, setId] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      unwrap(apiClient.patch(url, { productId: id, stationIds: ids })),
    onSuccess: () => products.refetch(),
  });
  const available = products.data?.filter((p) => p.allowPickup);
  return (
    <div className="space-y-3 border-t pt-4 text-sm">
      <select
        aria-label="Product"
        className={input}
        value={id}
        onChange={(e) => {
          const product = available?.find((p) => p.id === e.target.value);
          setId(e.target.value);
          setIds(product?.stationIds ?? []);
          save.reset();
        }}
      >
        <option value="">
          {available?.length === 0
            ? "No pickup-enabled products"
            : "Choose a product"}
        </option>
        {available?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {id && (
        <>
          <p>
            Leave all boxes clear to allow every approved, active station,
            including future stations.
          </p>
          {stations.map((s) => (
            <label className="block" key={s.id}>
              <input
                type="checkbox"
                checked={ids.includes(s.id)}
                onChange={() => {
                  setIds(toggleStation(ids, s.id));
                  save.reset();
                }}
              />{" "}
              {s.name} - {s.address}
            </label>
          ))}
          {ids.some((key) => !stations.some((s) => s.id === key)) && (
            <button
              className={button}
              onClick={() =>
                setIds(ids.filter((key) => stations.some((s) => s.id === key)))
              }
            >
              Remove unavailable assignments
            </button>
          )}
          <button
            className={primary}
            disabled={
              save.isPending ||
              ids.some((key) => !stations.some((s) => s.id === key))
            }
            onClick={() => save.mutate()}
          >
            Save pickup options
          </button>
          {save.isSuccess && <p role="status">Pickup options saved.</p>}
        </>
      )}
      <Failure error={products.error || save.error} />
    </div>
  );
}

function Review({
  row,
  stations,
  done,
}: {
  row: Row;
  stations: Station[];
  done: () => void;
}) {
  const { station: s, vendorId, storeName } = row;
  const [reason, setReason] = useState("");
  const [products, setProducts] = useState(false);
  const review = useMutation({
    mutationFn: (decision: Decision) =>
      unwrap(
        apiClient.patch(path + "/" + vendorId + "/" + s.id + "/review", {
          decision,
          revision: s.revision,
          reason: decision === "approved" ? undefined : reason.trim(),
        }),
      ),
    onSuccess: done,
  });
  const suspended = s.review === "suspended";
  const approved = s.review === "approved";
  return (
    <article className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            className="text-sm underline"
            href={"/admin/vendors/" + vendorId}
          >
            {storeName}
          </Link>
          <h2 className="text-lg font-semibold">{s.name}</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">
          {stationStatus(s)}
          {!s.active && " / Paused by seller"}
        </span>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {stationKeys
          .filter((k) => k !== "name" && s[k])
          .map((k) => (
            <div key={k}>
              <dt className="text-slate-500">{fields[k]}</dt>
              <dd className="break-words">{s[k]}</dd>
            </div>
          ))}
      </dl>
      {s.reason && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm">{s.reason}</p>
      )}
      {!suspended && (
        <input
          className={input}
          maxLength={500}
          aria-label="Reason for seller"
          placeholder="Reason for the seller (required for changes, rejection or suspension)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}
      <fieldset disabled={review.isPending} className="flex flex-wrap gap-2">
        {!approved && (
          <button className={primary} onClick={() => review.mutate("approved")}>
            {suspended ? "Reinstate" : "Approve"}
          </button>
        )}
        {!suspended && !s.official && (
          <>
            <button
              className={button}
              disabled={!reason.trim()}
              onClick={() => review.mutate("corrections")}
            >
              Request changes
            </button>
            <button
              className={button}
              disabled={!reason.trim()}
              onClick={() => review.mutate("rejected")}
            >
              Reject
            </button>
          </>
        )}
        {approved && (
          <button
            className={button}
            disabled={!reason.trim()}
            onClick={() => review.mutate("suspended")}
          >
            Suspend for this store
          </button>
        )}
        {canCollect(s) && (
          <button className={button} onClick={() => setProducts(!products)}>
            {products ? "Close" : "Manage store products"}
          </button>
        )}
      </fieldset>
      <Failure error={review.error} />
      {products && <Products vendorId={vendorId} stations={stations} />}
    </article>
  );
}

function Queue() {
  const vendorId = useSearchParams().get("vendorId");
  const client = useQueryClient();
  const [filter, setFilter] = useState(vendorId ? "" : "pending");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const rows = useQuery({
    queryKey: [path, "queue", vendorId],
    queryFn: () =>
      unwrap(
        apiClient.get<Row[]>(
          path + (vendorId ? "?vendorId=" + encodeURIComponent(vendorId) : ""),
        ),
      ),
  });
  const refresh = () => client.invalidateQueries({ queryKey: [path, "queue"] });
  const byStore = new Map<string, Station[]>();
  for (const { vendorId, station } of rows.data ?? []) {
    if (!canCollect(station)) continue;
    const list = byStore.get(vendorId) ?? [];
    list.push(station);
    byStore.set(vendorId, list);
  }
  const visible = rows.data?.filter(
    ({ station: s, storeName }) =>
      (!filter || s.review === filter) &&
      [storeName, s.name, s.address, s.campus]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pickup stations</h1>
        <button className={primary} onClick={() => setCreating(!creating)}>
          {creating ? "Cancel" : "Add official station"}
        </button>
      </div>
      {vendorId && (
        <Link className="underline" href={path}>
          View all stores
        </Link>
      )}
      {creating && (
        <OfficialForm
          done={() => {
            setCreating(false);
            setFilter("approved");
            setSearch("");
            return refresh();
          }}
        />
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className={input}
          value={search}
          placeholder="Search store, station, address or campus"
          aria-label="Search stations"
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={input + " sm:max-w-56"}
          aria-label="Review status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {Object.entries(reviewLabels).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <Failure error={rows.error} />
      {rows.isLoading && <p>Loading stations...</p>}
      {visible?.length === 0 && <p>No stations match this view.</p>}
      {visible?.map((row) => (
        <Review
          key={[row.vendorId, row.station.id, row.station.revision].join("/")}
          row={row}
          done={refresh}
          stations={byStore.get(row.vendorId) ?? []}
        />
      ))}
    </div>
  );
}

export default function PickupStations() {
  return (
    <Suspense>
      <Queue />
    </Suspense>
  );
}
