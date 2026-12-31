import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

describe("Batch 10 — CI quality build DB, 320px welcome modal & mobile drawer badge", () => {
  it("configures quality job in ci.yml with disposable Postgres only on schema push and Next.js build", () => {
    const ciYml = readRepoFile(".github/workflows/ci.yml");

    const qualityStart = ciYml.indexOf("  quality:");
    const integrationStart = ciYml.indexOf("  integration:");
    expect(qualityStart).toBeGreaterThan(-1);
    expect(integrationStart).toBeGreaterThan(qualityStart);

    const qualityBlock = ciYml.slice(qualityStart, integrationStart);
    const integrationBlock = ciYml.slice(integrationStart);

    expect(qualityBlock).toContain("image: postgres:16-alpine");
    expect(qualityBlock).toContain("npx prisma db push --skip-generate");
    expect(qualityBlock).toContain("npm run build");
    expect(qualityBlock.indexOf("npx prisma db push --skip-generate")).toBeLessThan(
      qualityBlock.indexOf("npm run build"),
    );

    const unitTestsIdx = qualityBlock.indexOf("- name: Unit tests");
    const pushSchemaIdx = qualityBlock.indexOf("- name: Push schema for Next.js build");
    expect(unitTestsIdx).toBeGreaterThan(-1);
    expect(pushSchemaIdx).toBeGreaterThan(unitTestsIdx);

    const beforePush = qualityBlock.slice(0, pushSchemaIdx);
    expect(beforePush).not.toContain("DATABASE_URL:");
    expect(beforePush).not.toContain("DIRECT_URL:");

    const pushAndBuild = qualityBlock.slice(pushSchemaIdx);
    expect(pushAndBuild.match(/DATABASE_URL:/g)?.length).toBe(2);
    expect(pushAndBuild.match(/DIRECT_URL:/g)?.length).toBe(2);

    expect(integrationBlock).toContain("npm run test:int");
    expect(integrationBlock).toContain("image: postgres:16-alpine");
  });

  it("keeps welcome onboarding modal X close and primary CTA visible within 100dvh while body scrolls", () => {
    const modalSource = readRepoFile("src/components/announcements/welcome-onboarding-modal.tsx");

    expect(modalSource).toContain("createPortal");
    expect(modalSource).toContain('data-testid="welcome-modal-card"');
    expect(modalSource).toContain("max-h-[calc(100dvh-2rem)]");
    expect(modalSource).toContain("flex-col overflow-hidden");
    expect(modalSource).toContain('data-testid="welcome-modal-close-x"');
    expect(modalSource).toContain('data-testid="welcome-modal-body"');
    expect(modalSource).toContain("flex-1 min-h-0 overflow-y-auto");
    expect(modalSource).toContain('data-testid="welcome-modal-action-btn"');
    expect(modalSource).toContain('"rtl"');
  });

  it("renders mobile drawer header with inline flex spacing so role badge never overlaps close button", () => {
    const appShellSource = readRepoFile("src/components/layout/app-shell.tsx");

    expect(appShellSource).toContain('id="mobile-nav-drawer"');
    expect(appShellSource).toContain("inDrawer?: boolean");
    expect(appShellSource).toContain('data-testid={inDrawer ? "mobile-drawer-role-badge" : undefined}');
    expect(appShellSource).toContain('data-testid="mobile-drawer-close"');
    expect(appShellSource).toContain("flex items-center gap-2 border-b border-sidebar-border");
    expect(appShellSource).toContain("flex-wrap");
    expect(appShellSource).toContain("Ops");
    expect(appShellSource).toContain("Confirmatrice");
    expect(appShellSource).toContain("Partner");
  });
});
