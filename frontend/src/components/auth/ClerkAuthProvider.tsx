import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClerkProvider,
  Show as ClerkShow,
  SignIn as ClerkSignIn,
  SignInButton as ClerkSignInButton,
  SignUp as ClerkSignUp,
  UserButton as ClerkUserButton,
  useAuth as useClerkAuth,
  useUser as useClerkUser,
} from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import { ChefHat, Bike, LogOut, User as UserIcon } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { apiPost, setAuthTokenGetter } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Role } from "@/lib/types";

// Brand Clerk once: warm culinary dark theme, orange accent.
const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#EA580C",
    colorBackground: "#161A22",
    colorForeground: "#F5F7FA",
    colorInput: "#1F2430",
    colorInputForeground: "#F5F7FA",
    colorBorder: "#272E3F",
    borderRadius: "0.75rem",
    fontFamily: "'DM Sans Variable', sans-serif",
  },
  captcha: { theme: "dark" as const },
};

interface ClerkConfig {
  enabled: boolean;
  mode?: "clerk" | "dev";
  dev_auth?: boolean;
  publishable_key: string;
  proxy_url: string;
}

export interface AppUserInfo {
  fullName: string | null;
  email: string | null;
  roleHint?: Role;
}

interface AuthBridgeValue {
  mode: "clerk" | "dev";
  devAuthEnabled: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  user: AppUserInfo | null;
  customerLogin: (name: string, phone: string) => Promise<void>;
  adminPinLogin: (phone: string, pin: string) => Promise<void>;
  devSignIn: (email: string, name?: string, role?: Role, phone?: string) => Promise<void>;
  requestPhoneOtp: (phone: string) => Promise<{ sent: boolean; phone: string; is_admin: boolean; dev_otp: string }>;
  verifyPhoneOtp: (phone: string, otp: string, name?: string) => Promise<void>;
  devSignOut: () => void;
}

const AuthBridgeContext = createContext<AuthBridgeValue | null>(null);
const DEV_SESSION_KEY = "nk_dev_session_v1";

interface DevSession {
  token: string;
  user_id: string;
  email: string;
  name: string;
  roleHint?: Role;
}

function readDevSession(): DevSession | null {
  try {
    const raw = localStorage.getItem(DEV_SESSION_KEY);
    return raw ? (JSON.parse(raw) as DevSession) : null;
  } catch {
    return null;
  }
}

/** Registers Clerk's getToken with the typed fetch layer and populates AuthBridgeContext. */
function ClerkTokenBridge({ children }: { children: ReactNode }) {
  const { getToken, isLoaded: authLoaded, userId } = useClerkAuth();
  const { isLoaded: userLoaded, isSignedIn, user } = useClerkUser();

  useEffect(() => {
    setAuthTokenGetter(getToken);
    if (authLoaded) {
      queryClient.invalidateQueries();
    }
  }, [getToken, authLoaded, userId]);

  const value: AuthBridgeValue = {
    mode: "clerk",
    devAuthEnabled: false,
    isLoaded: authLoaded && userLoaded,
    isSignedIn: !!isSignedIn,
    user: user
      ? {
          fullName: user.fullName ?? null,
          email: user.primaryEmailAddress?.emailAddress ?? null,
        }
      : null,
    customerLogin: async () => {},
    adminPinLogin: async () => {},
    devSignIn: async () => {},
    requestPhoneOtp: async () => ({ sent: false, phone: "", is_admin: false, dev_otp: "" }),
    verifyPhoneOtp: async () => {},
    devSignOut: () => {},
  };

  return <AuthBridgeContext.Provider value={value}>{children}</AuthBridgeContext.Provider>;
}

/** Standalone / local dev auth provider used when Clerk keys are not configured. */
function DevAuthProvider({ children, devAuthEnabled }: { children: ReactNode; devAuthEnabled: boolean }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<DevSession | null>(() => readDevSession());

  useEffect(() => {
    setAuthTokenGetter(async () => session?.token ?? null);
    queryClient.invalidateQueries();
  }, [session]);

  const applyAuthSession = useCallback((res: { token: string; user_id: string; email: string; name: string; role?: Role }) => {
    const next: DevSession = {
      token: res.token,
      user_id: res.user_id,
      email: res.email,
      name: res.name,
      roleHint: res.role,
    };
    localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(next));
    setAuthTokenGetter(async () => next.token);
    setSession(next);
    queryClient.clear();
  }, []);

  const customerLogin = useCallback(async (name: string, phone: string) => {
    const res = await apiPost<{ token: string; user_id: string; email: string; name: string; role: Role }>(
      "/auth/customer-login",
      { name, phone },
    );
    applyAuthSession(res);
  }, [applyAuthSession]);

  const adminPinLogin = useCallback(async (phone: string, pin: string) => {
    const res = await apiPost<{ token: string; user_id: string; email: string; name: string; role: Role }>(
      "/auth/admin-pin",
      { phone, pin },
    );
    applyAuthSession(res);
  }, [applyAuthSession]);

  const devSignIn = useCallback(async (email: string, name?: string, role?: Role, phone?: string) => {
    const res = await apiPost<{ token: string; user_id: string; email: string; name: string }>(
      "/dev-auth/login",
      { email, name: name ?? "", role, phone: phone ?? "" },
    );
    applyAuthSession({ ...res, role });
  }, [applyAuthSession]);

  const requestPhoneOtp = useCallback(async (phone: string) => {
    return apiPost<{ sent: boolean; phone: string; is_admin: boolean; dev_otp: string }>(
      "/dev-auth/phone-otp/request",
      { phone },
    );
  }, []);

  const verifyPhoneOtp = useCallback(async (phone: string, otp: string, name?: string) => {
    const res = await apiPost<{
      token: string;
      user_id: string;
      email: string;
      name: string;
      role: Role;
    }>("/dev-auth/phone-otp/verify", { phone, otp, name: name ?? "" });
    applyAuthSession(res);
  }, [applyAuthSession]);

  const devSignOut = useCallback(() => {
    localStorage.removeItem(DEV_SESSION_KEY);
    setAuthTokenGetter(null);
    setSession(null);
    queryClient.clear();
    navigate("/");
  }, [navigate]);

  const value: AuthBridgeValue = {
    mode: "dev",
    devAuthEnabled,
    isLoaded: true,
    isSignedIn: !!session,
    user: session ? { fullName: session.name, email: session.email, roleHint: session.roleHint } : null,
    customerLogin,
    adminPinLogin,
    devSignIn,
    requestPhoneOtp,
    verifyPhoneOtp,
    devSignOut,
  };

  return <AuthBridgeContext.Provider value={value}>{children}</AuthBridgeContext.Provider>;
}

export function useAppAuth(): AuthBridgeValue {
  const ctx = useContext(AuthBridgeContext);
  if (!ctx) throw new Error("useAppAuth must be used inside ClerkAuthProvider");
  return ctx;
}

export function AppShow({ when, children }: { when: "signed-in" | "signed-out"; children: ReactNode }) {
  const { mode, isLoaded, isSignedIn } = useAppAuth();
  if (mode === "clerk") {
    return <ClerkShow when={when}>{children}</ClerkShow>;
  }
  if (!isLoaded) return null;
  if (when === "signed-in" && isSignedIn) return <>{children}</>;
  if (when === "signed-out" && !isSignedIn) return <>{children}</>;
  return null;
}

export function AppSignInButton({ children }: { children: ReactNode }) {
  const { mode } = useAppAuth();
  const navigate = useNavigate();
  if (mode === "clerk") {
    return <ClerkSignInButton>{children}</ClerkSignInButton>;
  }
  return <span onClick={() => navigate("/sign-in")}>{children}</span>;
}

export function AppUserButton() {
  const { mode, devAuthEnabled, user, devSignIn, devSignOut } = useAppAuth();
  const navigate = useNavigate();

  if (mode === "clerk") {
    return <ClerkUserButton />;
  }

  const initials = (user?.fullName || user?.email || "U")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="gap-2 rounded-full border-[#272E3F] bg-[#161A22] px-2.5"
          />
        }
      >
        <span className="flex size-5 items-center justify-center rounded-full bg-[#EA580C] text-[10px] font-bold text-white">
          {initials}
        </span>
        <span className="hidden max-w-28 truncate text-xs sm:inline">{user?.fullName ?? "Account"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 border-[#272E3F] bg-[#161A22]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        {devAuthEnabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Quick switch (Dev)
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() =>
                  void devSignIn("customer@example.com", "Aarav Customer", "customer").then(() => navigate("/menu"))
                }
              >
                <UserIcon className="mr-2 size-4 text-[#FB923C]" />
                Customer account
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  void devSignIn("owner@example.com", "Nikhil (Kitchen Admin)", "admin", "8309355542").then(() =>
                    navigate("/admin"),
                  )
                }
              >
                <ChefHat className="mr-2 size-4 text-[#10B981]" />
                Kitchen Admin (8309355542)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  void devSignIn("rider@example.com", "Raju Rider", "partner").then(() => navigate("/delivery"))
                }
              >
                <Bike className="mr-2 size-4 text-[#60A5FA]" />
                Delivery Partner
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={devSignOut} className="text-[#fca5a5]">
          <LogOut className="mr-2 size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { ClerkSignIn, ClerkSignUp };

// Starts Clerk from the backend's runtime config when configured, or enables local dev auth.
export default function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0): Promise<void> => {
      try {
        const res = await fetch("/api/clerk/config");
        if (res.ok) {
          const cfg = (await res.json()) as ClerkConfig;
          if (!cancelled) setConfig(cfg);
          return;
        }
      } catch {
        // backend starting — retry below
      }
      if (cancelled) return;
      if (attempt >= 12) return setUnavailable(true);
      setTimeout(() => void load(attempt + 1), 1000);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#0D0F12] p-6 text-center text-muted-foreground">
        Backend server is unreachable. Start the API on port 8001 and refresh the page.
      </div>
    );
  }
  if (!config) return null;

  if (!config.enabled) {
    return <DevAuthProvider devAuthEnabled={!!config.dev_auth}>{children}</DevAuthProvider>;
  }

  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      <ClerkTokenBridge>{children}</ClerkTokenBridge>
    </ClerkProvider>
  );
}
