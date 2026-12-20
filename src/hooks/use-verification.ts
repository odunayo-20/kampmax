"use client";

import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import {
  fetchFreelancerVerification,
  fetchVendorVerification,
  saveVendorContact,
  requestFreelancerVerification,
  setVendorBusinessType,
  submitVendorVerification,
  uploadVendorDocument,
  type VendorBusinessType,
} from "@/services/verification";

const VENDOR_KEY = ["verification", "vendor"] as const;
const FREELANCER_KEY = ["verification", "freelancer"] as const;

/** The signed-in vendor's real verification state; shared by the page and the banner. */
export function useVendorVerification() {
  const { status } = useAuth();
  return useQuery({
    queryKey: VENDOR_KEY,
    queryFn: fetchVendorVerification,
    enabled: status === "authenticated",
    staleTime: 30_000,
    retry: false,
  });
}

type Contact = { phone?: string | null; businessAddress?: string | null };

export function useVerificationContact(profile: Contact | undefined, editable: boolean) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Contact>({});
  const phone = draft.phone ?? profile?.phone ?? "";
  const address = draft.businessAddress ?? profile?.businessAddress ?? "";
  const validPhone = /^(?:0|\+?234)[789][01]\d{8}$/.test(phone.replace(/[\s-]/g, ""));
  const valid = validPhone && !!address.trim();
  const dirty = phone.trim() !== (profile?.phone ?? "") || address.trim() !== (profile?.businessAddress ?? "");
  const {mutate, isPending, isError, error, reset} = useMutation({
    mutationFn: saveVendorContact,
    onSuccess: async () => {
      await client.invalidateQueries({queryKey: VENDOR_KEY});
      void client.invalidateQueries({queryKey: ["vendor"]});
    }
  });
  const save = useCallback(() => mutate({phone: phone.trim(),businessAddress: address.trim()}), [phone, address, mutate]);
  useEffect(() => {
    if (!editable || !valid || !dirty || isPending || isError) return;
    const timer = setTimeout(save, 900);
    return () => clearTimeout(timer);
  }, [editable, valid, dirty, isPending, isError, save]);
  function change(value: Contact) {
    if (isError) reset();
    setDraft(old => ({...old,...value}));
  }
  return {phone, address, change, save, ready:valid && !dirty && !isPending,
    message: error?.message || (isPending ? "Saving details..." : !validPhone ? "Enter a Nigerian phone number, e.g. 0803 123 4567." : !address.trim() ? "Enter your business address." : dirty ? "Changes will save automatically." : "Contact details saved."),
    retry: isError && valid};
}

export function useVendorVerificationActions() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<number | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: VENDOR_KEY });
  return {
    progress,
    upload: useMutation({
      onMutate: () => { setProgress(null); },
      mutationFn: ({ type, file }: { type: string; file: File }) => uploadVendorDocument(type, file, setProgress),
      onSuccess: refresh,
    }),
    changeBusinessType: useMutation({
      mutationFn: (type: VendorBusinessType) => setVendorBusinessType(type),
      onSuccess: refresh,
    }),
    submit: useMutation({ mutationFn: submitVendorVerification, onSuccess: refresh }),
  };
}

export function useFreelancerVerification() {
  const { status } = useAuth();
  return useQuery({
    queryKey: FREELANCER_KEY,
    queryFn: fetchFreelancerVerification,
    enabled: status === "authenticated",
    staleTime: 30_000,
    retry: false,
  });
}

export function useRequestFreelancerVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestFreelancerVerification,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FREELANCER_KEY }),
  });
}
