import { render } from 'preact';
import { MantineProvider } from '@mantine/core';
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

render(
  <NuqsAdapter>
    <MantineProvider defaultColorScheme="auto">
      <App />
    </MantineProvider>
  </NuqsAdapter>,
  document.getElementById('app')!,
);
