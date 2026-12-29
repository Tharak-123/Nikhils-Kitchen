import { createContext, useContext } from "react";

export interface DeveloperModalContextValue {
  open: boolean;
  openDeveloperModal: () => void;
  closeDeveloperModal: () => void;
}

export const DeveloperModalContext = createContext<DeveloperModalContextValue | null>(null);

export function useDeveloperModal(): DeveloperModalContextValue {
  const ctx = useContext(DeveloperModalContext);
  return (
    ctx ?? {
      open: false,
      openDeveloperModal: () => {},
      closeDeveloperModal: () => {},
    }
  );
}
