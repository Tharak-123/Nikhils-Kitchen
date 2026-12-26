import { useQuery } from "@tanstack/react-query";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { apiGet } from "./api";
import type { Me } from "./types";

/** The signed-in user's app profile (role + contact), fetched only while signed in. */
export function useMe() {
  const { isSignedIn, isLoaded } = useAppAuth();
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<Me>("/me"),
    enabled: isLoaded && !!isSignedIn,
    retry: false,
  });
  return {
    me: q.data,
    role: q.data?.role,
    isLoading: !isLoaded || (isSignedIn && q.isPending),
    isSignedIn: !!isSignedIn,
  };
}
