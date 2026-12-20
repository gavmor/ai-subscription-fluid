import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider, Switch } from '@mantine/core';

function CreamSwitch() {
  const [checked, setChecked] = useState(false);
  return (
    <Switch
      label="Cream rises"
      checked={checked}
      onChange={(e) => {
        setChecked(e.currentTarget.checked);
        document.dispatchEvent(new CustomEvent('cream-rises', { detail: e.currentTarget.checked }));
      }}
    />
  );
}

createRoot(document.getElementById('cream-switch')).render(
  <MantineProvider defaultColorScheme="auto">
    <CreamSwitch />
  </MantineProvider>
);
