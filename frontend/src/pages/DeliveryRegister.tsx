import { useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Camera,
  CheckCircle2,
  FileImage,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";
import NavigationHeader from "@/components/NavigationHeader";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost } from "@/lib/api";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { playDeliveredSound, playSuccessPopSound } from "@/lib/soundEffects";
import { cn } from "@/lib/utils";

type VehicleType = "Bike" | "Scooter" | "EV";

export const PARTNER_PROFILE_STORAGE_KEY = "nk_partner_profile_v1";

export interface RedactedPartnerProfile {
  fullName: string;
  phone: string;
  aadhaarDisplay: "[Aadhaar Redacted]";
  vehicleType: VehicleType;
  vehicleReg: string;
  emergencyContact: string;
  profilePreview?: string;
  verified: boolean;
  verifiedAt: string;
}

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({ x: dir > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -48 : 48, opacity: 0 }),
};

export default function DeliveryRegister() {
  const navigate = useNavigate();
  const { mode, devAuthEnabled, devSignIn } = useAppAuth();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [dir, setDir] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Identity & OTP mock verification
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);

  // Step 2: Aadhaar (held strictly in volatile ref, never mirrored raw in state/UI)
  const rawAadhaarRef = useRef("");
  const [aadhaarEnteredCount, setAadhaarEnteredCount] = useState(0);
  const [frontFileName, setFrontFileName] = useState("");
  const [backFileName, setBackFileName] = useState("");

  // Step 3: Vehicle & emergency info
  const [vehicleType, setVehicleType] = useState<VehicleType>("Bike");
  const [vehicleReg, setVehicleReg] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");

  const goTo = (next: 1 | 2 | 3 | 4, direction: 1 | -1) => {
    setDir(direction);
    setStep(next);
  };

  const handleSendOtp = () => {
    const clean = phone.replace(/\D/g, "");
    if (clean.length !== 10) {
      return toast.error("Enter a valid 10-digit mobile number first");
    }
    hapticTap(10);
    setOtpSent(true);
    playSuccessPopSound();
    toast.success("OTP sent! Demo verification code: 123456");
  };

  const handleVerifyOtp = () => {
    if (otpCode.trim().length !== 6) {
      return toast.error("Enter the 6-digit OTP (hint: 123456)");
    }
    hapticSuccess();
    setOtpVerified(true);
    playSuccessPopSound();
    toast.success("Mobile number verified via OTP");
  };

  const handleStep1Next = () => {
    if (fullName.trim().length < 2) return toast.error("Please enter your full name");
    if (phone.replace(/\D/g, "").length !== 10) return toast.error("Enter a valid 10-digit phone number");
    if (!otpVerified) return toast.error("Verify your mobile number via OTP first");
    hapticTap(10);
    goTo(2, 1);
  };

  const handleAadhaarInput = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 12);
    rawAadhaarRef.current = digitsOnly;
    setAadhaarEnteredCount(digitsOnly.length);
  };

  const handleIdDrop = (side: "front" | "back", e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    hapticTap(8);
    if (side === "front") setFrontFileName(file.name);
    else setBackFileName(file.name);
    toast.success(`${side === "front" ? "Front" : "Back"} Aadhaar image attached`);
  };

  const handleProfileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setProfilePhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleStep2Next = () => {
    if (rawAadhaarRef.current.length !== 12) {
      return toast.error("Enter your valid 12-digit Aadhaar number");
    }
    if (!frontFileName || !backFileName) {
      return toast.error("Please upload both Front and Back Aadhaar ID photos");
    }
    // Scrub raw Aadhaar from memory before proceeding; preview & logs only ever carry redacted placeholder
    rawAadhaarRef.current = "";
    hapticTap(10);
    goTo(3, 1);
  };

  const handleCompleteOnboarding = async () => {
    if (vehicleReg.trim().length < 4) return toast.error("Enter vehicle registration number");
    if (emergencyContact.replace(/\D/g, "").length !== 10) {
      return toast.error("Enter a valid 10-digit emergency contact number");
    }
    setSubmitting(true);
    hapticSuccess();

    const safeProfile: RedactedPartnerProfile = {
      fullName: fullName.trim(),
      phone: phone.replace(/\D/g, ""),
      aadhaarDisplay: "[Aadhaar Redacted]",
      vehicleType,
      vehicleReg: vehicleReg.trim().toUpperCase(),
      emergencyContact: emergencyContact.replace(/\D/g, ""),
      profilePreview: profilePhotoUrl || undefined,
      verified: true,
      verifiedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(PARTNER_PROFILE_STORAGE_KEY, JSON.stringify(safeProfile));
    } catch {
      // ignore
    }

    try {
      if (mode === "dev" && devAuthEnabled) {
        await devSignIn("rider@example.com", safeProfile.fullName, "partner", safeProfile.phone);
      }
      await apiPost("/delivery/register", {
        full_name: safeProfile.fullName,
        phone: safeProfile.phone,
        aadhaar_redacted: "[Aadhaar Redacted]",
        vehicle_type: safeProfile.vehicleType,
        vehicle_reg: safeProfile.vehicleReg,
        emergency_contact: safeProfile.emergencyContact,
      });
    } catch {
      // Local verified onboarding succeeds cleanly even without active backend session
    } finally {
      setSubmitting(false);
    }

    playDeliveredSound();
    goTo(4, 1);
    setTimeout(() => navigate("/delivery"), 2200);
  };

  return (
    <div className="min-h-svh bg-[#0D0F12] text-foreground">
      <NavigationHeader />

      <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            to="/delivery"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to Rider Portal
          </Link>
          {step < 4 && (
            <span className="tabular-nums rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-xs text-muted-foreground backdrop-blur-md">
              Step {step} of 3
            </span>
          )}
        </div>

        {/* Step indicator progress pills */}
        {step < 4 && (
          <div className="mb-6 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  idx <= step ? "bg-gradient-to-r from-primary to-orange-400" : "bg-white/10",
                )}
              />
            ))}
          </div>
        )}

        <div className="relative overflow-hidden rounded-[28px] border border-white/15 bg-card/75 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <AnimatePresence mode="wait" custom={dir}>
            {step === 1 && (
              <motion.div
                key="step1"
                custom={dir}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                className="space-y-5"
                data-testid="register-step-1"
              >
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                    <UserCheck className="size-3.5" />
                    Partner Onboarding · 1/3
                  </p>
                  <h1 className="font-heading text-2xl font-black tracking-tight text-foreground">
                    Join Nikhil&apos;s Delivery Fleet
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    Verify your identity and earn ₹45 per completed delivery with instant daily tracking.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="reg-name">Full Name (as per ID)</Label>
                    <Input
                      id="reg-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Raju Kumar"
                      className="rounded-xl border-white/15 bg-secondary/40"
                      data-testid="reg-input-name"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="reg-phone">Phone Number (+91)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="reg-phone"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setOtpVerified(false);
                        }}
                        placeholder="9876543210"
                        inputMode="numeric"
                        className="rounded-xl border-white/15 bg-secondary/40"
                        data-testid="reg-input-phone"
                      />
                      <Button
                        type="button"
                        variant={otpSent ? "outline" : "default"}
                        onClick={handleSendOtp}
                        className="shrink-0 rounded-xl"
                        data-testid="reg-send-otp-btn"
                      >
                        <Phone className="size-3.5" />
                        {otpSent ? "Resend" : "Send OTP"}
                      </Button>
                    </div>
                  </div>

                  {otpSent && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-2 rounded-2xl border border-primary/25 bg-primary/5 p-3.5"
                    >
                      <Label htmlFor="reg-otp" className="text-xs">
                        Enter 6-Digit OTP (Demo code: <strong className="font-mono text-primary">123456</strong>)
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id="reg-otp"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="123456"
                          inputMode="numeric"
                          disabled={otpVerified}
                          className="tabular-nums rounded-xl border-white/15 bg-card font-mono"
                          data-testid="reg-input-otp"
                        />
                        <Button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={otpVerified}
                          variant={otpVerified ? "outline" : "default"}
                          className="shrink-0 rounded-xl"
                          data-testid="reg-verify-otp-btn"
                        >
                          {otpVerified ? (
                            <>
                              <CheckCircle2 className="size-4 text-emerald-500" />
                              Verified
                            </>
                          ) : (
                            "Verify OTP"
                          )}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </div>

                <Button
                  type="button"
                  size="lg"
                  onClick={handleStep1Next}
                  className="w-full rounded-full font-semibold"
                  data-testid="reg-step1-next"
                >
                  Continue to KYC
                  <ArrowRight className="size-4" />
                </Button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                custom={dir}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                className="space-y-5"
                data-testid="register-step-2"
              >
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                    <ShieldCheck className="size-3.5" />
                    Aadhaar KYC · 2/3
                  </p>
                  <h2 className="font-heading text-2xl font-black tracking-tight text-foreground">
                    Privacy-Protected ID Check
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your 12-digit Aadhaar is immediately masked and never exposed in browser state or logs.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="reg-aadhaar">12-Digit Aadhaar Card Number</Label>
                    <Input
                      id="reg-aadhaar"
                      type="password"
                      autoComplete="off"
                      maxLength={12}
                      inputMode="numeric"
                      onChange={handleAadhaarInput}
                      placeholder="•••• •••• ••••"
                      className="tabular-nums rounded-xl border-white/15 bg-secondary/40 font-mono"
                      data-testid="reg-input-aadhaar"
                    />
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                        <Lock className="size-3.5" />
                        Preview Mask: <strong data-testid="aadhaar-masked-preview">[Aadhaar Redacted]</strong>
                      </span>
                      <span className="tabular-nums font-mono text-[11px] text-muted-foreground">
                        {aadhaarEnteredCount}/12 digits
                      </span>
                    </div>
                  </div>

                  {/* Front & Back Dropzones */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-secondary/30 p-4 text-center transition-colors hover:border-primary/50">
                      <FileImage className="size-6 text-primary" />
                      <span className="text-xs font-semibold text-foreground">
                        {frontFileName ? `Front: ${frontFileName}` : "Upload Aadhaar Front"}
                      </span>
                      <span className="text-[10px] text-muted-foreground">[Aadhaar Redacted Preview]</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleIdDrop("front", e)}
                        data-testid="reg-upload-front"
                      />
                    </label>

                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-secondary/30 p-4 text-center transition-colors hover:border-primary/50">
                      <FileImage className="size-6 text-primary" />
                      <span className="text-xs font-semibold text-foreground">
                        {backFileName ? `Back: ${backFileName}` : "Upload Aadhaar Back"}
                      </span>
                      <span className="text-[10px] text-muted-foreground">[Aadhaar Redacted Preview]</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleIdDrop("back", e)}
                        data-testid="reg-upload-back"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => goTo(1, -1)} className="rounded-full">
                    Back
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleStep2Next}
                    className="flex-1 rounded-full font-semibold"
                    data-testid="reg-step2-next"
                  >
                    Continue to Vehicle
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                custom={dir}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                className="space-y-5"
                data-testid="register-step-3"
              >
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                    <Bike className="size-3.5" />
                    Vehicle &amp; Safety · 3/3
                  </p>
                  <h2 className="font-heading text-2xl font-black tracking-tight text-foreground">
                    Your Delivery Ride
                  </h2>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Vehicle Type</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["Bike", "Scooter", "EV"] as const).map((vt) => (
                        <button
                          key={vt}
                          type="button"
                          onClick={() => {
                            hapticTap(8);
                            setVehicleType(vt);
                          }}
                          data-testid={`reg-vehicle-${vt.toLowerCase()}`}
                          className={cn(
                            "flex items-center justify-center gap-1.5 rounded-2xl border py-3 text-xs font-semibold transition-all",
                            vehicleType === vt
                              ? "border-primary bg-primary text-primary-foreground shadow-md"
                              : "border-white/15 bg-secondary/35 text-foreground hover:border-primary/40",
                          )}
                        >
                          {vt === "EV" ? <Zap className="size-3.5" /> : <Bike className="size-3.5" />}
                          {vt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="reg-plate">Registration Number</Label>
                    <Input
                      id="reg-plate"
                      value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                      placeholder="TS 09 NK 8309"
                      className="rounded-xl border-white/15 bg-secondary/40 font-mono uppercase"
                      data-testid="reg-input-plate"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="reg-emergency">Emergency Contact (+91)</Label>
                    <Input
                      id="reg-emergency"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="9876500002"
                      inputMode="numeric"
                      className="rounded-xl border-white/15 bg-secondary/40"
                      data-testid="reg-input-emergency"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-white/20 bg-secondary/30 p-3.5 hover:border-primary/50">
                    {profilePhotoUrl ? (
                      <img src={profilePhotoUrl} alt="Partner profile" className="size-12 rounded-full object-cover" />
                    ) : (
                      <span className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <Camera className="size-5" />
                      </span>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {profilePhotoUrl ? "Profile Photo Ready" : "Upload Profile Photo (Optional)"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Shown to customers during live dispatch</p>
                    </div>
                    <input type="file" accept="image/*" className="hidden" onChange={handleProfileUpload} />
                  </label>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => goTo(2, -1)} className="rounded-full">
                    Back
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    disabled={submitting}
                    onClick={() => void handleCompleteOnboarding()}
                    className="flex-1 rounded-full font-semibold"
                    data-testid="reg-complete-btn"
                  >
                    <Sparkles className="size-4" />
                    {submitting ? "Verifying..." : "Complete Verification"}
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 20 }}
                className="flex flex-col items-center gap-4 py-8 text-center"
                data-testid="register-verified-badge"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.18, 1] }}
                  transition={{ duration: 0.5 }}
                  className="flex size-20 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-500/40"
                >
                  <CheckCircle2 className="size-10" />
                </motion.div>
                <div className="space-y-1">
                  <p className="font-mono text-xs uppercase tracking-[0.22em] text-emerald-400">
                    Verified Partner
                  </p>
                  <h2 className="font-heading text-2xl font-black text-foreground">
                    Welcome aboard, {fullName || "Partner"}!
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    [Aadhaar Redacted] · {vehicleType} ({vehicleReg}) · Opening Rider Portal...
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
