import { render } from 'preact';
import { MantineProvider, type MantineColorSchemeManager } from '@mantine/core';
import { NuqsAdapter } from 'nuqs/adapters/react';
import createPVFS from 'liquid-layers-wasm';
// Full stylesheet: per-component CSS files omit the default CSS
// variables (--mantine-color-*, --mantine-primary-color-filled, ...)
// that Switch/Button paint with, leaving them invisible.
import '@mantine/core/styles.css';
import './styles.css';
import { App } from './App';

const globalModule = ((globalThis as unknown as { Module?: Partial<PvfsModule> }).Module ??= {});
void createPVFS().then((wasm) => Object.assign(globalModule, wasm));

// Always follow OS prefers-color-scheme rather than reading an unnamespaced
// localStorage['mantine-color-scheme-value'] that another page on the same origin may have set.
const autoColorSchemeManager: MantineColorSchemeManager = {
  get: (defaultValue) => defaultValue,
  set: () => {},
  subscribe: () => {},
  unsubscribe: () => {},
  clear: () => {},
};

render(
  <NuqsAdapter>
    <MantineProvider defaultColorScheme="auto" colorSchemeManager={autoColorSchemeManager}>
      <App />
    </MantineProvider>
  </NuqsAdapter>,
  document.getElementById('app')!,
);
