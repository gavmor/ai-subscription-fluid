import type { MainModule } from 'liquid-layers-wasm';

declare global {
  type PvfsModule = MainModule;
  // Populated by src/main.tsx from the liquid-layers-wasm ESM package (or mocked in unit tests).
  var Module: Partial<MainModule>;
}

export {};
