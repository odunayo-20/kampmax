import { Suspense } from "react";
import { AcceptInviteForm } from "@/components/admin/AcceptInviteForm";

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={null}>
      <AcceptInviteForm />
    </Suspense>
  );
}
