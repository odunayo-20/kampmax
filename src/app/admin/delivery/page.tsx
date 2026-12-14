"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { MoneyCheckPanel } from "@/components/admin/delivery/MoneyCheckPanel";
import { PricingPanel } from "@/components/admin/delivery/PricingPanel";
import { ZonesPanel } from "@/components/admin/delivery/ZonesPanel";
import { Tabs } from "@/components/admin/delivery/fields";

type Tab = "pricing" | "zones" | "money";

export default function AdminDeliverySettingsPage() {
  const [tab, setTab] = useState<Tab>("pricing");
  return (
    <>
      <AdminPageHeader title="Delivery pricing" description="What delivery costs, where it is offered, and a check that the money adds up." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "pricing", label: "Pricing" },
          { value: "zones", label: "Zones" },
          { value: "money", label: "Money check" },
        ]}
      />
      {tab === "pricing" && <PricingPanel />}
      {tab === "zones" && <ZonesPanel />}
      {tab === "money" && <MoneyCheckPanel />}
    </>
  );
}
