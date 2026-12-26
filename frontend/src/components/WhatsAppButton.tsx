import type { ReactNode } from "react";
import { SiWhatsapp } from "@icons-pack/react-simple-icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  href: string;
  testid: string;
  children: ReactNode;
  className?: string;
}

/** Green click-to-chat link styled as a button — opens WhatsApp with a pre-filled message. */
export default function WhatsAppButton({ href, testid, children, className }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={testid}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "gap-2 border-[#25D366]/40 bg-[#25D366]/10 text-[#4ADE80] hover:bg-[#25D366]/20 hover:text-[#4ADE80]",
        className,
      )}
    >
      <SiWhatsapp className="size-4" />
      {children}
    </a>
  );
}