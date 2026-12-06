import { Capacitor, registerPlugin } from '@capacitor/core';

interface SharedFilesPlugin {
  /** True when another app shared files that have not been taken yet. */
  hasShared(): Promise<{ value: boolean }>;
  /** Returns the shared files (base64) and forgets them. */
  take(): Promise<{ files: { name: string; base64: string }[] }>;
  addListener(event: 'shared', listener: () => void): Promise<{ remove: () => Promise<void> }>;
}

// Native code in MainActivity's plugin; it only exists on Android.
const SharedFiles = registerPlugin<SharedFilesPlugin>('SharedFiles');

export const fileFromBase64 = (name: string, base64: string): File =>
  new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], name);

/** Files another app shared with Holgura (the share menu). Empty on the web and when nothing was shared. */
export const takeSharedFiles = async (): Promise<File[]> =>
  Capacitor.isNativePlatform() ? (await SharedFiles.take()).files.map((file) => fileFromBase64(file.name, file.base64)) : [];

/** Calls `onShared` now if files are waiting, and every time Android hands the app more files. */
export const onSharedFiles = (onShared: () => void): void => {
  if (Capacitor.isNativePlatform()) {
    void SharedFiles.addListener('shared', onShared);
    void SharedFiles.hasShared().then(({ value }) => (value ? onShared() : undefined));
  }
};
