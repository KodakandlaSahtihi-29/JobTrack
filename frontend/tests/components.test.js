import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');

describe('ApplicationList empty state rendering', () => {
  let viteServer;
  let ApplicationList;

  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      configFile: path.join(frontendRoot, 'vite.config.js'),
      server: { middlewareMode: true },
      logLevel: 'silent',
    });
    const mod = await viteServer.ssrLoadModule('/src/components/ApplicationList.jsx');
    ApplicationList = mod.ApplicationList;
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it('renders the default empty state when no applications are returned', () => {
    const html = renderToStaticMarkup(
      React.createElement(ApplicationList, {
        applications: [],
        isLoading: false,
        error: '',
        hasActiveFilters: false,
        onRetry: () => {},
        onAddClick: () => {},
        onClearFilters: () => {},
        onView: () => {},
        onEdit: () => {},
        onDelete: () => {},
      })
    );

    assert.match(html, /No applications yet/);
    assert.match(html, /Add First Application/);
  });

  it('renders the filtered empty state when active filters return no matches', () => {
    const html = renderToStaticMarkup(
      React.createElement(ApplicationList, {
        applications: [],
        isLoading: false,
        error: '',
        hasActiveFilters: true,
        onRetry: () => {},
        onAddClick: () => {},
        onClearFilters: () => {},
        onView: () => {},
        onEdit: () => {},
        onDelete: () => {},
      })
    );

    assert.match(html, /No matching applications/);
    assert.match(html, /Clear Filters/);
  });
});
