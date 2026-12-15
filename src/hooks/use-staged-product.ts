"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { chatRefId } from "@/lib/chat-refs";
import { fetchProductById } from "@/services/products";

/**
 * The product a chat was opened from ("Message seller" on a product page), ready to go with the first message
 * (`/chat/<id>?product=<uuid>`). The address is untrusted, so it only counts when it is one clean id, the product
 * exists, and it belongs to the store this chat is with: a crafted link cannot put anyone else's product into
 * the message box.
 */
export function useStagedProduct(rawParam: unknown, chatVendorId: string | null | undefined) {
  const router = useRouter();
  const pathname = usePathname();
  const id = chatRefId(rawParam);
  const query = useQuery({
    queryKey: ["chat-ref", "product", id],
    enabled: !!id && !!chatVendorId,
    retry: false,
    queryFn: async () => {
      const { data } = await fetchProductById(id!);
      if (!data) throw new Error("gone");
      return data;
    },
  });
  const productId = id && query.data && query.data.vendorId === chatVendorId ? id : null;
  /** Drops the product from the address, so a refresh does not stage it again. */
  const clear = useCallback(() => router.replace(pathname), [router, pathname]);
  return { productId, clear };
}
