import { render } from 'preact';
import { MantineProvider } from '@mantine/core';
// Full stylesheet: per-component CSS files omit the default CSS
// variables (--mantine-color-*, --mantine-primary-color-filled, ...)
// that Switch/Button paint with, leaving them invisible.
import '@mantine/core/styles.css';
import './styles.css';
import { App } from './App';

render(
  <MantineProvider defaultColorScheme="auto">
    <App />
  </MantineProvider>,
  document.getElementById('app')!,
);
