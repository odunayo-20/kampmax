"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DeliveriesPanel } from "@/components/admin/delivery/DeliveriesPanel";
import { SplitsPanel } from "@/components/admin/delivery/SplitsPanel";
import { Tabs } from "@/components/admin/delivery/fields";

type Tab = "deliveries" | "splits";

export default function AdminDeliveriesPage() {
  const [tab, setTab] = useState<Tab>("deliveries");
  return (
    <>
      <AdminPageHeader title="Deliveries" description="Every shipment, failed deliveries, and requests to send an order in parts." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "deliveries", label: "Shipments" },
          { value: "splits", label: "Split requests" },
        ]}
      />
      {tab === "deliveries" && <DeliveriesPanel />}
      {tab === "splits" && <SplitsPanel />}
    </>
  );
}
