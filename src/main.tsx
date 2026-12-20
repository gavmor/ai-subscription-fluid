import { render } from 'preact';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles/Switch.css';
import '@mantine/core/styles/InlineInput.css';
import '@mantine/core/styles/Button.css';
import './styles.css';
import { App } from './App';

render(
  <MantineProvider defaultColorScheme="auto">
    <App />
  </MantineProvider>,
  document.getElementById('app')!,
);
