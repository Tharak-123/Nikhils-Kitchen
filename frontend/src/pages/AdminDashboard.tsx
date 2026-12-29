import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Film,
  ImageIcon,
  Loader2,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import NavigationHeader from "@/components/NavigationHeader";
import OwnerKitchenBoard from "@/components/OwnerKitchenBoard";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, ApiError } from "@/lib/api";
import { KITCHEN_LOCATION_URL, OFFICIAL_UPI_ID } from "@/lib/brand";
import { inr } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { useMe } from "@/lib/useMe";
import type {
  AdminRiderBonusEntry,
  KitchenSettings,
  MenuItem,
  MenuItemInput,
  Order,
  OrderStats,
  OrderStatus,
  Role,
  UsersResponse,
} from "@/lib/types";

function getApiError(e: unknown, fallback: string): string {
  if (e instanceof ApiError) {
    const detail = (e.body as { detail?: unknown } | null)?.detail;
    if (typeof detail === "string") return detail;
  }
  return fallback;
}

export default function AdminDashboard() {
  const { mode, devAuthEnabled, isLoaded, isSignedIn, adminPinLogin, devSignIn } = useAppAuth();
  const { role, isLoading: meLoading } = useMe();
  const qc = useQueryClient();
  const [gatePhone, setGatePhone] = useState("8309355542");
  const [gatePin, setGatePin] = useState("");
  const [menuAuditFilter, setMenuAuditFilter] = useState<"all" | "audited" | "flagged">("all");
  const [menuSearch, setMenuSearch] = useState("");
  const [imageDrafts, setImageDrafts] = useState<Record<string, string>>({});
  const [poolPanelOpen, setPoolPanelOpen] = useState(true);

  const isAdmin = role === "admin";

  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => apiGet<OrderStats>("/orders/stats"),
    enabled: isAdmin,
    refetchInterval: 5000,
  });

  const { data: orders } = useQuery({
    queryKey: ["orders"],
    queryFn: () => apiGet<Order[]>("/orders"),
    enabled: isAdmin,
    refetchInterval: 5000,
  });

  const { data: menu } = useQuery({
    queryKey: ["menu"],
    queryFn: () => apiGet<MenuItem[]>("/menu"),
    enabled: isAdmin,
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    enabled: isAdmin,
  });

  const { data: usersData } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => apiGet<UsersResponse>("/users"),
    enabled: isAdmin,
  });

  const { data: riderBonusPool } = useQuery({
    queryKey: ["admin-rider-bonus-pool"],
    queryFn: () => apiGet<AdminRiderBonusEntry[]>("/admin/rider-bonus-pool"),
    enabled: isAdmin,
    refetchInterval: 8000,
  });

  const partners = (usersData?.users ?? []).filter((u) => u.role === "partner");

  // Optimistic order status transition
  const updateOrderStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      apiPatch<Order>(`/orders/${id}/status`, { status }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ["orders"] });
      const prev = qc.getQueryData<Order[]>(["orders"]);
      if (prev) {
        qc.setQueryData<Order[]>(
          ["orders"],
          prev.map((o) => (o.id === id ? { ...o, status } : o)),
        );
      }
      return { prev };
    },
    onSuccess: (updated) => {
      toast.success(`Order #${updated.number} → ${updated.status.replace(/_/g, " ")}`);
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["orders"], ctx.prev);
      toast.error(getApiError(e, "Could not update order status"));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
  });

  const assignRider = useMutation({
    mutationFn: ({ id, partnerId }: { id: string; partnerId: string }) =>
      apiPatch<Order>(`/orders/${id}/assign`, { partner_id: partnerId }),
    onSuccess: (updated) => {
      toast.success(`Assigned ${updated.partner_name ?? "rider"} to #${updated.number}`);
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not assign delivery partner")),
  });

  const confirmPayment = useMutation({
    mutationFn: (id: string) => apiPatch<Order>(`/orders/${id}/payment`, { payment_status: "paid" }),
    onSuccess: (updated) => {
      toast.success(`Payment verified for #${updated.number}`);
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not verify payment")),
  });

  const saveTracking = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { partner_name?: string; partner_phone?: string; live_location_url?: string };
    }) => apiPatch<Order>(`/orders/${id}/tracking`, payload),
    onSuccess: (updated) => {
      toast.success(`Live WhatsApp tracking saved for #${updated.number}`);
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not save tracking info")),
  });

  // Menu creation state
  const [newDish, setNewDish] = useState<MenuItemInput>({
    name: "",
    description: "",
    price: 249,
    category: "Biryani & Rice",
    image_url: "",
    is_veg: true,
    is_available: true,
    is_special: false,
    spice_level: 1,
  });

  const createDish = useMutation({
    mutationFn: (body: MenuItemInput) => apiPost<MenuItem>("/menu", body),
    onSuccess: (created) => {
      toast.success(`Added ${created.name}`);
      setNewDish({
        name: "",
        description: "",
        price: 249,
        category: "Biryani & Rice",
        image_url: "",
        is_veg: true,
        is_available: true,
        is_special: false,
        spice_level: 1,
      });
      void qc.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not create menu item")),
  });

  // Optimistic menu availability / special toggle
  const updateDish = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<MenuItemInput> }) =>
      apiPut<MenuItem>(`/menu/${id}`, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ["menu"] });
      const prev = qc.getQueryData<MenuItem[]>(["menu"]);
      if (prev) {
        qc.setQueryData<MenuItem[]>(
          ["menu"],
          prev.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        );
      }
      return { prev };
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["menu"], ctx.prev);
      toast.error(getApiError(e, "Could not update menu item"));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["menu"] });
    },
  });

  const deleteDish = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/menu/${id}`),
    onSuccess: () => {
      toast.success("Dish removed");
      void qc.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not delete dish")),
  });

  // Optimistic settings update (Busy Mode + Kitchen Open/Closed + Configuration)
  const [settingsDraft, setSettingsDraft] = useState<Partial<KitchenSettings>>({});
  const effectiveSettings = settings ? { ...settings, ...settingsDraft } : null;

  const saveSettings = useMutation({
    mutationFn: (body: Partial<KitchenSettings>) => apiPut<KitchenSettings>("/settings", body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: ["settings"] });
      const prev = qc.getQueryData<KitchenSettings>(["settings"]);
      if (prev) {
        qc.setQueryData<KitchenSettings>(["settings"], { ...prev, ...body });
      }
      return { prev };
    },
    onSuccess: () => {
      setSettingsDraft({});
      toast.success("Kitchen settings updated");
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["settings"], ctx.prev);
      toast.error(getApiError(e, "Could not save settings"));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  const updateUserRole = useMutation({
    mutationFn: ({ userId, nextRole }: { userId: string; nextRole: Role }) =>
      apiPatch(`/users/${userId}/role`, { role: nextRole }),
    onSuccess: () => {
      toast.success("Role updated");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not update role")),
  });

  const updateUserPhone = useMutation({
    mutationFn: ({ userId, phone }: { userId: string; phone: string }) =>
      apiPatch(`/users/${userId}/contact`, { phone }),
    onSuccess: () => {
      toast.success("Contact updated");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e) => toast.error(getApiError(e, "Could not update contact")),
  });

  if (!isLoaded || (isSignedIn && meLoading)) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (!isSignedIn || !isAdmin) {
    return (
      <div className="min-h-svh bg-background text-foreground">
        <NavigationHeader />
        <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-20 text-center">
          <ChefHat className="size-12 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-foreground">Kitchen HQ</h1>
          <p className="text-sm text-muted-foreground">
            {isSignedIn
              ? "Your current account does not have Kitchen Admin permissions."
              : "Sign in with a Kitchen Admin account to manage orders, menu items, and riders."}
          </p>
          <div className="w-full max-w-xs space-y-3">
            {mode === "dev" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void adminPinLogin(gatePhone, gatePin)
                    .then(() => toast.success("Unlocked Kitchen HQ!"))
                    .catch(() => toast.error("Invalid admin mobile or PIN"));
                }}
                className="space-y-2.5 rounded-2xl border border-border bg-card p-4 text-left"
              >
                <Input
                  value={gatePhone}
                  onChange={(e) => setGatePhone(e.target.value)}
                  placeholder="8309355542"
                  inputMode="tel"
                />
                <Input
                  type="password"
                  value={gatePin}
                  onChange={(e) => setGatePin(e.target.value)}
                  placeholder="Admin PIN"
                />
                <Button type="submit" className="w-full rounded-full">
                  Unlock Kitchen HQ
                </Button>
              </form>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              {mode === "dev" && devAuthEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={() =>
                    void devSignIn("owner@example.com", "Nikhil (Kitchen Admin)", "admin", "8309355542")
                  }
                >
                  Dev Quick Admin
                </Button>
              )}
              <Link to="/menu">
                <Button variant="outline" className="rounded-full">
                  Back to menu
                </Button>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const handleAddDish = (e: FormEvent) => {
    e.preventDefault();
    if (!newDish.name.trim()) return toast.error("Dish name is required");
    createDish.mutate(newDish);
  };

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo className="size-11 rounded-xl border border-primary/40 shadow-md" />
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">One-Thumb Kitchen Mode</p>
              <h1 className="font-heading text-3xl font-black tracking-tight text-foreground">Kitchen HQ</h1>
            </div>
          </div>
          {effectiveSettings && (
            <Button
              type="button"
              variant={effectiveSettings.kitchen_open ? "outline" : "destructive"}
              className="rounded-full"
              onClick={() => {
                hapticTap(12);
                saveSettings.mutate({ kitchen_open: !effectiveSettings.kitchen_open });
              }}
            >
              {effectiveSettings.kitchen_open ? "Kitchen Open (Click to Close)" : "Kitchen Closed (Click to Open)"}
            </Button>
          )}
        </div>

        <Tabs defaultValue="orders" className="space-y-6">
          <TabsList className="bg-secondary/60 p-1">
            <TabsTrigger value="orders" className="gap-1.5">
              <ChefHat className="size-4" />
              Kitchen Board ({(orders ?? []).length})
            </TabsTrigger>
            <TabsTrigger value="menu" className="gap-1.5">
              <UtensilsCrossed className="size-4" />
              Menu ({(menu ?? []).length})
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5">
              <Settings className="size-4" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="team" className="gap-1.5">
              <Users className="size-4" />
              Team ({(usersData?.users ?? []).length})
            </TabsTrigger>
          </TabsList>

          {/* One-Thumb Kitchen Board */}
          <TabsContent value="orders">
            <OwnerKitchenBoard
              orders={orders ?? []}
              menu={menu ?? []}
              stats={stats}
              settings={settings}
              partners={partners}
              onAdvanceStatus={(id, status) => updateOrderStatus.mutate({ id, status })}
              onAssignRider={(id, partnerId) => assignRider.mutate({ id, partnerId })}
              onConfirmPayment={(id) => confirmPayment.mutate(id)}
              onSaveTracking={(id, payload) => saveTracking.mutate({ id, payload })}
              onToggleSoldOut={(item) =>
                updateDish.mutate({ id: item.id, patch: { is_available: !item.is_available } })
              }
              onToggleBusyMode={(nextBusy) => saveSettings.mutate({ busy_mode: nextBusy })}
            />
          </TabsContent>

          {/* Menu CRUD */}
          <TabsContent value="menu" className="space-y-6">
            <Card className="rounded-[24px] border-border bg-card">
              <CardHeader>
                <CardTitle className="font-heading text-lg">Add a new dish</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddDish} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="grid gap-1.5">
                    <Label>Dish name</Label>
                    <Input
                      value={newDish.name}
                      onChange={(e) => setNewDish((d) => ({ ...d, name: e.target.value }))}
                      placeholder="Hyderabadi Mutton Haleem"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Category</Label>
                    <Input
                      value={newDish.category}
                      onChange={(e) => setNewDish((d) => ({ ...d, category: e.target.value }))}
                      placeholder="Biryani & Rice"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Price (₹)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={newDish.price}
                      onChange={(e) => setNewDish((d) => ({ ...d, price: Number(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Image URL (optional)</Label>
                    <Input
                      value={newDish.image_url}
                      onChange={(e) => setNewDish((d) => ({ ...d, image_url: e.target.value }))}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label>Description</Label>
                    <Input
                      value={newDish.description}
                      onChange={(e) => setNewDish((d) => ({ ...d, description: e.target.value }))}
                      placeholder="Slow-cooked with royal spices..."
                    />
                  </div>
                  <div className="flex items-end gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={newDish.is_veg}
                        onCheckedChange={(v) => setNewDish((d) => ({ ...d, is_veg: v === true }))}
                      />
                      Veg
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={newDish.is_special}
                        onCheckedChange={(v) => setNewDish((d) => ({ ...d, is_special: v === true }))}
                      />
                      Special
                    </label>
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full rounded-full" disabled={createDish.isPending}>
                      <Plus className="size-4" />
                      Add dish
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Image Audit Checklist & Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <ImageIcon className="size-4 text-primary" />
                  <p className="font-heading text-sm font-bold text-foreground">
                    Menu Photo &amp; 2s Video Audit Checklist
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-emerald-500">
                    {(menu ?? []).filter((m) => m.image_audited).length} / {(menu ?? []).length}
                  </span>{" "}
                  verified ·{" "}
                  <span className="font-semibold text-amber-500">
                    {(menu ?? []).filter((m) => !m.image_audited).length} needs review
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Filter dish or category..."
                    className="h-8 w-44 rounded-full pl-8 text-xs"
                  />
                </div>
                {(
                  [
                    { key: "all", label: `All (${(menu ?? []).length})` },
                    {
                      key: "audited",
                      label: `Verified (${(menu ?? []).filter((m) => m.image_audited).length})`,
                    },
                    {
                      key: "flagged",
                      label: `Needs Audit (${(menu ?? []).filter((m) => !m.image_audited).length})`,
                    },
                  ] as const
                ).map((opt) => (
                  <Button
                    key={opt.key}
                    type="button"
                    size="xs"
                    variant={menuAuditFilter === opt.key ? "default" : "outline"}
                    onClick={() => setMenuAuditFilter(opt.key)}
                    className="rounded-full"
                    data-testid={`admin-audit-filter-${opt.key}`}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(menu ?? [])
                .filter((item) => {
                  if (menuAuditFilter === "audited" && !item.image_audited) return false;
                  if (menuAuditFilter === "flagged" && item.image_audited) return false;
                  const q = menuSearch.trim().toLowerCase();
                  if (q && !`${item.name} ${item.category}`.toLowerCase().includes(q)) return false;
                  return true;
                })
                .map((item) => {
                  const draftUrl = imageDrafts[item.id] ?? item.image_url;
                  const urlDirty = draftUrl.trim() !== (item.image_url || "");
                  return (
                    <Card key={item.id} className="overflow-hidden rounded-[22px] border-border bg-card">
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                        <img
                          src={draftUrl || "/dishes/non-veg-biryani-chicken-dum-biryani.jpg"}
                          alt={item.name}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                              item.image_audited
                                ? "border border-emerald-400/40 bg-emerald-950/75 text-emerald-200"
                                : "border border-amber-400/40 bg-amber-950/80 text-amber-200"
                            }`}
                          >
                            {item.image_audited ? (
                              <>
                                <CheckCircle2 className="size-3" /> Verified
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="size-3" /> Needs Audit
                              </>
                            )}
                          </span>
                          {item.video_url && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
                              <Film className="size-2.5 text-emerald-400" /> 2s MP4
                            </span>
                          )}
                        </div>
                      </div>
                      <CardContent className="space-y-3 pt-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-heading font-semibold text-foreground">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{item.category}</p>
                          </div>
                          <span className="tabular-nums font-mono text-sm font-semibold text-primary">
                            {inr(item.price)}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>

                        {/* Replace image URL & audit status */}
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={draftUrl}
                            onChange={(e) =>
                              setImageDrafts((d) => ({ ...d, [item.id]: e.target.value }))
                            }
                            placeholder="Image path or URL"
                            className="h-7 flex-1 text-[11px]"
                            aria-label={`Image URL for ${item.name}`}
                          />
                          {urlDirty && (
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => {
                                updateDish.mutate({
                                  id: item.id,
                                  patch: { image_url: draftUrl.trim(), image_audited: true },
                                });
                              }}
                            >
                              Save
                            </Button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant={item.is_available ? "outline" : "destructive"}
                              onClick={() => {
                                hapticTap(10);
                                updateDish.mutate({ id: item.id, patch: { is_available: !item.is_available } });
                              }}
                            >
                              {item.is_available ? "In stock" : "Sold out"}
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant={item.is_special ? "default" : "ghost"}
                              onClick={() => {
                                hapticTap(10);
                                updateDish.mutate({ id: item.id, patch: { is_special: !item.is_special } });
                              }}
                            >
                              Special
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant={item.image_audited ? "outline" : "secondary"}
                              onClick={() => {
                                hapticTap(10);
                                updateDish.mutate({
                                  id: item.id,
                                  patch: { image_audited: !item.image_audited },
                                });
                              }}
                              data-testid={`admin-audit-toggle-${item.id}`}
                            >
                              {item.image_audited ? "Flag Photo" : "Approve Photo"}
                            </Button>
                          </div>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => deleteDish.mutate(item.id)}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          </TabsContent>

          {/* Settings */}
          <TabsContent value="settings">
            {effectiveSettings && (
              <Card className="rounded-[24px] border-border bg-card">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">Kitchen configuration</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Kitchen name</Label>
                    <Input
                      value={effectiveSettings.kitchen_name}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, kitchen_name: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Kitchen Admin Mobile (OTP &amp; Alerts)</Label>
                    <Input
                      value={effectiveSettings.admin_phone ?? "8309355542"}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, admin_phone: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Customer Support / Catering Phone</Label>
                    <Input
                      value={effectiveSettings.support_phone ?? "7337331372"}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, support_phone: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>WhatsApp Dispatch Number (with country code)</Label>
                    <Input
                      value={effectiveSettings.kitchen_whatsapp}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, kitchen_whatsapp: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label>Tagline</Label>
                    <Input
                      value={effectiveSettings.tagline}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, tagline: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>UPI ID</Label>
                    <Input
                      value={effectiveSettings.upi_id || OFFICIAL_UPI_ID}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, upi_id: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Base ETA (minutes)</Label>
                    <Input
                      type="number"
                      value={effectiveSettings.eta_minutes}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({ ...d, eta_minutes: Number(e.target.value) || 30 }))
                      }
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Delivery fee (₹)</Label>
                    <Input
                      type="number"
                      value={effectiveSettings.delivery_fee}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({ ...d, delivery_fee: Number(e.target.value) || 0 }))
                      }
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Free delivery above (₹, 0 = flat fee)</Label>
                    <Input
                      type="number"
                      value={effectiveSettings.free_delivery_above}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({ ...d, free_delivery_above: Number(e.target.value) || 0 }))
                      }
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Daily revenue target (₹)</Label>
                    <Input
                      type="number"
                      value={effectiveSettings.daily_revenue_target ?? 15000}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({ ...d, daily_revenue_target: Number(e.target.value) || 0 }))
                      }
                    />
                  </div>
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label>Google Maps Kitchen Location URL</Label>
                    <Input
                      value={effectiveSettings.location_url ?? KITCHEN_LOCATION_URL}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, location_url: e.target.value }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      className="rounded-full"
                      disabled={saveSettings.isPending || Object.keys(settingsDraft).length === 0}
                      onClick={() => saveSettings.mutate(settingsDraft)}
                    >
                      Save settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Team & Admin-Only Rider Bonus Pool */}
          <TabsContent value="team" className="space-y-6">
            {/* Collapsible Admin-Only Silent ₹2 Reserve & 100-Order Milestone Ledger */}
            <Card className="rounded-[24px] border-amber-500/30 bg-card shadow-lg" data-testid="admin-rider-bonus-pool">
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 font-heading text-lg">
                    <Award className="size-5 text-amber-500" />
                    Rider Bonus Pool Ledger (Admin Only)
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Tracks Gross Delivery Fees, Net Paid to Riders, Silent ₹2/order Reserve Pool &amp; 100-Order Milestone Progress.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPoolPanelOpen((v) => !v)}
                  className="gap-1.5 rounded-full"
                >
                  {poolPanelOpen ? (
                    <>
                      Collapse <ChevronUp className="size-3.5" />
                    </>
                  ) : (
                    <>
                      Expand <ChevronDown className="size-3.5" />
                    </>
                  )}
                </Button>
              </CardHeader>
              {poolPanelOpen && (
                <CardContent className="space-y-3">
                  {(() => {
                    const liveEntries = riderBonusPool ?? [];
                    let qaEntry: AdminRiderBonusEntry | null = null;
                    try {
                      const raw = localStorage.getItem("nk_qa_admin_pool_v1");
                      if (raw) qaEntry = JSON.parse(raw) as AdminRiderBonusEntry;
                    } catch {
                      // ignore
                    }
                    const rows = liveEntries.length > 0 ? liveEntries : qaEntry ? [qaEntry] : [];
                    if (rows.length === 0) {
                      return (
                        <p className="text-xs text-muted-foreground">
                          No completed rider deliveries recorded yet. Complete orders or run QA simulation in /delivery to inspect reserve balances.
                        </p>
                      );
                    }
                    return rows.map((entry) => (
                      <div
                        key={entry.partner_id}
                        className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4 sm:grid-cols-5"
                      >
                        <div>
                          <p className="font-heading text-sm font-bold text-foreground">{entry.partner_name}</p>
                          <p className="text-[11px] text-muted-foreground">{entry.partner_phone || entry.partner_id}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Gross Collected</p>
                          <p className="tabular-nums font-mono text-sm font-bold text-foreground">
                            {inr(entry.gross_delivery_fees)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Net Paid Rider</p>
                          <p className="tabular-nums font-mono text-sm font-bold text-emerald-500">
                            {inr(entry.net_paid_to_rider)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Silent Reserve (₹2/ord)</p>
                          <p className="tabular-nums font-mono text-sm font-bold text-amber-500">
                            {inr(entry.silent_reserve_balance)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">100-Order Milestone</p>
                          <p className="tabular-nums font-mono text-sm font-bold text-primary">
                            {entry.milestone_cycle_progress} / 100
                          </p>
                          {entry.loyalty_bonuses_awarded > 0 && (
                            <p className="tabular-nums text-[10px] text-emerald-500">
                              Awarded: {inr(entry.loyalty_bonuses_awarded)}
                            </p>
                          )}
                        </div>
                      </div>
                    ));
                  })()}
                </CardContent>
              )}
            </Card>

            <Card className="rounded-[24px] border-border bg-card">
              <CardHeader>
                <CardTitle className="font-heading text-lg">Users, roles &amp; rider phones</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(usersData?.users ?? []).map((u) => (
                  <div
                    key={u.user_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/40 p-3"
                  >
                    <div className="min-w-44">
                      <p className="text-sm font-medium text-foreground">{u.name || "Unnamed user"}</p>
                      <p className="text-xs text-muted-foreground">{u.email || u.user_id}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        defaultValue={u.phone}
                        placeholder="WhatsApp phone"
                        className="w-40 bg-card"
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (u.phone || "")) {
                            updateUserPhone.mutate({ userId: u.user_id, phone: val });
                          }
                        }}
                      />
                      <Select
                        value={u.role}
                        onValueChange={(nextRole) => {
                          if (nextRole && nextRole !== u.role) {
                            updateUserRole.mutate({ userId: u.user_id, nextRole: nextRole as Role });
                          }
                        }}
                      >
                        <SelectTrigger className="w-32 bg-card">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(usersData?.roles ?? ["admin", "partner", "customer"]).map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
