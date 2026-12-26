import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Bike, ChefHat, KeyRound, Loader2, Phone, ShieldCheck, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { ClerkSignIn, ClerkSignUp, useAppAuth } from "@/components/auth/ClerkAuthProvider";
import NavigationHeader from "@/components/NavigationHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import type { Role } from "@/lib/types";

function DevAuthCard({ heading }: { heading: string }) {
  const { isSignedIn, devAuthEnabled, customerLogin, adminPinLogin, devSignIn } = useAppAuth();
  const navigate = useNavigate();

  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [adminPhone, setAdminPhone] = useState("8309355542");
  const [adminPin, setAdminPin] = useState("");
  const [loading, setLoading] = useState(false);

  if (isSignedIn) {
    return <Navigate to="/" replace />;
  }

  const handleCustomerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (custName.trim().length < 2) {
      toast.error("Please enter your name");
      return;
    }
    if (custPhone.replace(/\D/g, "").length < 10) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }
    setLoading(true);
    try {
      await customerLogin(custName.trim(), custPhone.trim());
      hapticSuccess();
      toast.success(`Welcome, ${custName.trim()}!`);
      navigate("/menu");
    } catch (err) {
      const detail = err instanceof ApiError ? (err.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Could not sign in");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (adminPin.trim().length < 4) {
      toast.error("Enter your Kitchen Admin PIN");
      return;
    }
    setLoading(true);
    try {
      await adminPinLogin(adminPhone.trim(), adminPin.trim());
      hapticSuccess();
      toast.success("Welcome to Kitchen HQ!");
      navigate("/admin");
    } catch (err) {
      const detail = err instanceof ApiError ? (err.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Invalid admin mobile or PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (
    targetEmail: string,
    targetName: string,
    targetRole: Role,
    dest: string,
    targetPhone?: string,
  ) => {
    setLoading(true);
    try {
      await devSignIn(targetEmail, targetName, targetRole, targetPhone);
      hapticSuccess();
      toast.success(`Signed in as ${targetName || targetEmail}`);
      navigate(dest);
    } catch {
      toast.error("Could not sign in — check that the backend is running");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md rounded-[28px] border-border bg-card shadow-xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-xs font-medium text-primary">
          <ShieldCheck className="size-4" />
          Nikhil&apos;s Cloud Kitchen Sign-In
        </div>
        <CardTitle className="font-heading text-2xl text-foreground">{heading}</CardTitle>
        <CardDescription>
          Customers sign in instantly with name &amp; mobile. Kitchen Owners sign in with mobile{" "}
          <strong className="font-mono text-foreground">8309355542</strong> &amp; Admin PIN.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Tabs defaultValue="customer" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 bg-secondary/60 p-1">
            <TabsTrigger value="customer" onClick={() => hapticTap(8)}>
              Customer
            </TabsTrigger>
            <TabsTrigger value="admin" onClick={() => hapticTap(8)}>
              Kitchen Admin
            </TabsTrigger>
          </TabsList>

          <TabsContent value="customer">
            <form onSubmit={handleCustomerSubmit} className="space-y-3.5">
              <div className="grid gap-1.5">
                <Label htmlFor="cust-name">Your name</Label>
                <Input
                  id="cust-name"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Aarav Reddy"
                  data-testid="customer-login-name"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="cust-phone">Mobile number</Label>
                <Input
                  id="cust-phone"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="98765 43210"
                  inputMode="tel"
                  data-testid="customer-login-phone"
                />
              </div>
              <Button type="submit" className="w-full rounded-full" disabled={loading} data-testid="customer-login-submit">
                {loading ? <Loader2 className="size-4 animate-spin" /> : "Continue to menu"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="admin">
            <form onSubmit={handleAdminSubmit} className="space-y-3.5">
              <div className="grid gap-1.5">
                <Label htmlFor="admin-phone" className="flex items-center gap-1.5">
                  <Phone className="size-3.5 text-primary" />
                  Kitchen Admin Mobile
                </Label>
                <Input
                  id="admin-phone"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="8309355542"
                  inputMode="tel"
                  data-testid="admin-login-phone"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="admin-pin" className="flex items-center gap-1.5">
                  <KeyRound className="size-3.5 text-primary" />
                  Admin PIN
                </Label>
                <Input
                  id="admin-pin"
                  type="password"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder="Enter your secret ADMIN_PIN"
                  data-testid="admin-login-pin"
                />
              </div>
              <Button type="submit" className="w-full rounded-full" disabled={loading} data-testid="admin-login-submit">
                {loading ? <Loader2 className="size-4 animate-spin" /> : "Unlock Kitchen HQ"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        {devAuthEnabled && (
          <div className="grid gap-2 border-t border-border pt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Local Dev Quick Switch (ALLOW_DEV_AUTH=true)
            </p>
            <Button
              type="button"
              variant="outline"
              className="justify-start gap-2 rounded-2xl border-border bg-secondary/50"
              disabled={loading}
              onClick={() => void handleDemoLogin("customer@example.com", "Aarav Customer", "customer", "/menu")}
              data-testid="dev-login-customer"
            >
              <UserIcon className="size-4 text-primary" />
              Continue as Customer
            </Button>
            <Button
              type="button"
              variant="outline"
              className="justify-start gap-2 rounded-2xl border-border bg-secondary/50"
              disabled={loading}
              onClick={() =>
                void handleDemoLogin("owner@example.com", "Nikhil (Kitchen Admin)", "admin", "/admin", "8309355542")
              }
              data-testid="dev-login-admin"
            >
              <ChefHat className="size-4 text-emerald-500" />
              Kitchen Admin HQ (8309355542)
            </Button>
            <Button
              type="button"
              variant="outline"
              className="justify-start gap-2 rounded-2xl border-border bg-secondary/50"
              disabled={loading}
              onClick={() => void handleDemoLogin("rider@example.com", "Raju Rider", "partner", "/delivery")}
              data-testid="dev-login-partner"
            >
              <Bike className="size-4 text-blue-500" />
              Continue as Delivery Partner
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SignInPage() {
  const { mode } = useAppAuth();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto flex max-w-7xl items-center justify-center px-4 py-14">
        {mode === "clerk" ? (
          <ClerkSignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
        ) : (
          <DevAuthCard heading="Sign in" />
        )}
      </main>
    </div>
  );
}

export function SignUpPage() {
  const { mode } = useAppAuth();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto flex max-w-7xl items-center justify-center px-4 py-14">
        {mode === "clerk" ? (
          <ClerkSignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
        ) : (
          <DevAuthCard heading="Create your account" />
        )}
      </main>
    </div>
  );
}
