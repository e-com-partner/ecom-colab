"use client";

import {
  Truck,
  Wallet,
  Users2,
  PackageCheck,
  CheckCircle2,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function FeaturesBento() {
  const { dict } = useI18n();
  const l = dict.landing;

  return (
    <section id="features" className="relative overflow-x-clip py-20 bg-slate-950 text-white border-t border-white/[0.08]">
      {/* Background ambient light */}
      <div
        className="pointer-events-none absolute right-0 top-1/3 -z-0 h-96 w-96 rounded-full opacity-20"
        style={{
          background: "radial-gradient(circle, rgba(59, 130, 246, 0.4) 0%, transparent 70%)",
          filter: "blur(60px)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 z-10">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center mb-16">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400 mb-4">
            <Sparkles className="h-3.5 w-3.5" />
            {l.bentoBadge}
          </div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">
            {l.bentoTitle}
            <span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">
              {l.bentoTitleHighlight}
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-400">
            {l.bentoSubtitle}
          </p>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Bento Card 1: Wide Card */}
          <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 p-6 sm:p-8 backdrop-blur-xl transition-all duration-300 hover:border-blue-500/30 hover:bg-slate-900/70">
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
                <Truck className="h-6 w-6" />
              </div>
              <span className="flex items-center text-xs font-medium text-blue-400">
                {l.bentoLogisticsTag} <ArrowUpRight className="ms-1 h-3.5 w-3.5" />
              </span>
            </div>

            <div className="mt-6">
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                {l.bentoLogisticsTitle}
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed max-w-xl">
                {l.bentoLogisticsDesc}
              </p>
            </div>

            {/* Interactive Timeline Mockup inside Card */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
              <div className="rounded-lg bg-white/[0.03] p-3 border border-white/05">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {l.bentoStep1Title}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{l.bentoStep1Desc}</p>
              </div>

              <div className="rounded-lg bg-white/[0.03] p-3 border border-white/05">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
                  <Truck className="h-3.5 w-3.5" /> {l.bentoStep2Title}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{l.bentoStep2Desc}</p>
              </div>

              <div className="rounded-lg bg-white/[0.03] p-3 border border-white/05">
                <div className="flex items-center gap-2 text-xs font-semibold text-purple-400">
                  <Wallet className="h-3.5 w-3.5" /> {l.bentoStep3Title}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{l.bentoStep3Desc}</p>
              </div>
            </div>
          </div>

          {/* Bento Card 2: Wallet */}
          <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 p-6 sm:p-8 backdrop-blur-xl transition-all duration-300 hover:border-emerald-500/30 hover:bg-slate-900/70">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
              <Wallet className="h-6 w-6" />
            </div>

            <h3 className="mt-6 text-xl font-bold text-white">
              {l.bentoWalletTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              {l.bentoWalletDesc}
            </p>
          </div>

          {/* Bento Card 3: Direct Referrals with 5 Rate Tiers */}
          <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 p-6 sm:p-8 backdrop-blur-xl transition-all duration-300 hover:border-purple-500/30 hover:bg-slate-900/70">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30">
              <Users2 className="h-6 w-6" />
            </div>

            <h3 className="mt-6 text-xl font-bold text-white">
              {l.bentoReferralTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              {l.bentoReferralDesc}
            </p>
          </div>

          {/* Bento Card 4: Wide Catalogue */}
          <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 p-6 sm:p-8 backdrop-blur-xl transition-all duration-300 hover:border-blue-500/30 hover:bg-slate-900/70">
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
                <PackageCheck className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-400 border border-blue-500/20">
                {l.bentoCatalogBadge}
              </span>
            </div>

            <div className="mt-6">
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                {l.bentoCatalogTitle}
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed max-w-xl">
                {l.bentoCatalogDesc}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
              <div className="rounded-lg bg-white/[0.03] p-2.5 border border-white/05">
                <span className="font-bold text-white block">{l.bentoCatElectronics}</span>
                <span className="text-[10px] text-slate-400">{l.bentoCatAvailable}</span>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2.5 border border-white/05">
                <span className="font-bold text-white block">{l.bentoCatBeauty}</span>
                <span className="text-[10px] text-slate-400">{l.bentoCatAvailable}</span>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2.5 border border-white/05">
                <span className="font-bold text-white block">{l.bentoCatHome}</span>
                <span className="text-[10px] text-slate-400">{l.bentoCatAvailable}</span>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2.5 border border-white/05">
                <span className="font-bold text-white block">{l.bentoCatFitness}</span>
                <span className="text-[10px] text-slate-400">{l.bentoCatAvailable}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
