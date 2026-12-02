import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { settingAreaTerms } from '../src/lib/admin-settings-search';

const source = (file: string) => readFileSync(file, 'utf8');

// co:mondi does not use the "Vorlagen" area (business documents, emails, sender). It is gone from navigation, search,
// tour, Help and dashboard; old addresses open the overview; "Seitenvorlagen" (templates) stays; nothing is deleted.
test('the "Vorlagen" area is retired in the co:mondi CMS, "Seitenvorlagen" stays', () => {
  const app = source('src/components/admin/admin-app.tsx');
  const nav = app.match(/^const nav = \[(.*)\] as const;$/m)?.[1] ?? '';
  assert.ok(nav.length > 100, 'navigation list found');
  assert.doesNotMatch(nav, /id: "documents"/);
  assert.match(nav, /id: "templates"/, 'Seitenvorlagen stay');
  assert.match(app, /export const retiredViews: ReadonlySet<AdminView> = new Set<AdminView>\(\["documents"\]\);/);
  assert.match(app, /function navigate\(next: AdminView,after\?:\(\)=>void,toolApproved=false\) \{\n    if \(retiredViews\.has\(next\)\) return false;/);
  assert.doesNotMatch(app, /onOpenDocuments=/, 'the settings no longer link to the area');
  assert.doesNotMatch(source('src/components/admin/workspace-navigation.tsx'), /"documents"/);
  // Settings search: the e-mail settings no longer promise templates.
  assert.doesNotMatch(settingAreaTerms('email'), /vorlagen|templates/);
  // Old addresses: /admin?view=documents and /admin/vorlagen open the overview.
  const page = source('src/app/admin/page.tsx');
  assert.match(page, /if \(view === 'documents'\) redirect\('\/admin'\);/);
  assert.doesNotMatch(page.match(/const views = new Set<AdminView>\(\[(.*)\]\);/)?.[1] ?? '', /'documents'/);
  assert.match(source('src/app/admin/vorlagen/page.tsx'), /redirect\('\/admin'\)/);
  // Automatic e-mails keep their stored or default templates: the store and its route stay.
  assert.match(source('src/app/api/admin/business-documents/route.ts'), /saveBusinessSettings|getBusinessSettings/);
});
