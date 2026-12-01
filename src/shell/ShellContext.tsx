import { createContext, useContext } from 'react';
import type { View } from './projects';

export interface ShellApi {
  view: View;
  go: (v: View) => void;
  /** Üç projedeki oturumu birden kapatır ve ortak giriş ekranına döner. */
  signOutAll: () => Promise<void>;
}

export const ShellCtx = createContext<ShellApi | null>(null);

export const useShell = () => {
  const c = useContext(ShellCtx);
  if (!c) throw new Error('useShell, ShellCtx içinde kullanılmalı');
  return c;
};
