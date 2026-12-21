"use client";

import React, { useState } from "react";
import { AccountIdentityContext } from "./account-avatar";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { PageTitleProvider } from "./page-title";

export type DashboardLayoutProps = {
  avatar?: string;
  displayName?: string;
  userEmail: string;
  isHr: boolean;
  chapterIds: string[];
  isChapterHead?: boolean;
  children: React.ReactNode;
};

export function DashboardLayout({
  avatar,
  displayName,
  userEmail,
  isHr,
  chapterIds,
  isChapterHead = false,
  children,
}: DashboardLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <AccountIdentityContext.Provider value={{ avatar, displayName }}>
    <PageTitleProvider>
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground font-sans">
      {/* Sidebar navigation */}
      <Sidebar
        userEmail={userEmail}
        isHr={isHr}
        chapterIds={chapterIds}
        isChapterHead={isChapterHead}
        collapsed={sidebarCollapsed}
      />

      {/* Main content pane */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header bar */}
        <Header
          userEmail={userEmail}
          isHr={isHr}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
        />

        {/* Scrollable page body. `scrollbar-gutter: stable` reserves the
            scrollbar's width even when content fits, so switching between a
            short and a tall view (e.g. the Candidates page's tabs) doesn't
            shift the whole layout by the scrollbar width. */}
        <main className="flex-1 overflow-y-auto bg-background px-4 py-4 [scrollbar-gutter:stable] md:px-6">
          <div className="w-full min-w-0">
            {children}
          </div>
        </main>
      </div>
    </div>
    </PageTitleProvider>
    </AccountIdentityContext.Provider>
  );
}
