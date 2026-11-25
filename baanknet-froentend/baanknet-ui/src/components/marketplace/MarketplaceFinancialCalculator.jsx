import React, { useState, useMemo } from "react";
import {
  Calculator,
  IndianRupee,
  TrendingUp,
  Users,
  CheckCircle2,
  Percent,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { formatInrPrice } from "../../services/marketplaceService";

export default function MarketplaceFinancialCalculator({ listing }) {
  const isRent = listing?.listingType === "Rent";
  const basePrice = Number(listing?.price || listing?.monthlyRent || listing?.askingPrice || 0);

  // Sale EMI Calculator states
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(20);

  // Rent Split & Move-in states
  const [roommates, setRoommates] = useState(1);

  const saleMetrics = useMemo(() => {
    if (isRent || basePrice <= 0) return null;
    const downPayment = Math.round((basePrice * downPaymentPct) / 100);
    const loanPrincipal = Math.max(0, basePrice - downPayment);
    const monthlyRate = interestRate / 12 / 100;
    const months = tenureYears * 12;

    let emi = 0;
    if (loanPrincipal > 0 && monthlyRate > 0 && months > 0) {
      const factor = Math.pow(1 + monthlyRate, months);
      emi = Math.round((loanPrincipal * monthlyRate * factor) / (factor - 1));
    } else if (loanPrincipal > 0 && months > 0) {
      emi = Math.round(loanPrincipal / months);
    }

    const totalPayable = emi * months;
    const totalInterest = Math.max(0, totalPayable - loanPrincipal);
    const principalSharePct =
      totalPayable > 0 ? Math.round((loanPrincipal / totalPayable) * 100) : 100;

    // Stamp Duty (~6%) + Registration (~1%)
    const stampDutyAndReg = Math.round(basePrice * 0.07);
    const brokerageEst = listing?.postedByRole === "Owner" ? 0 : Math.round(basePrice * 0.01);
    const totalAcquisitionCost = basePrice + stampDutyAndReg + brokerageEst;
    const estMonthlyRent = Math.round((basePrice * 0.036) / 12);
    const recommendedIncome = Math.round(emi * 2.2);

    return {
      downPayment,
      loanPrincipal,
      emi,
      totalPayable,
      totalInterest,
      principalSharePct,
      stampDutyAndReg,
      brokerageEst,
      totalAcquisitionCost,
      estMonthlyRent,
      recommendedIncome,
    };
  }, [isRent, basePrice, downPaymentPct, interestRate, tenureYears, listing?.postedByRole]);

  const rentMetrics = useMemo(() => {
    if (!isRent || basePrice <= 0) return null;
    const rent = basePrice;
    const deposit = Number(listing?.securityDeposit || rent * 2);
    const maintenance = Number(listing?.maintenanceCharges || 0);

    let brokerage = 0;
    if (listing?.brokerageType === "15 Days Rent") brokerage = Math.round(rent * 0.5);
    else if (listing?.brokerageType === "1 Month Rent") brokerage = rent;

    const monthlyTotal = rent + maintenance;
    const upfrontMoveInCost = monthlyTotal + deposit + brokerage;
    const perPersonMonthly = Math.round(monthlyTotal / Math.max(1, roommates));
    const perPersonUpfront = Math.round(upfrontMoveInCost / Math.max(1, roommates));
    const recommendedSalary = monthlyTotal * 3;

    return {
      rent,
      deposit,
      maintenance,
      brokerage,
      monthlyTotal,
      upfrontMoveInCost,
      perPersonMonthly,
      perPersonUpfront,
      recommendedSalary,
    };
  }, [isRent, basePrice, listing?.securityDeposit, listing?.maintenanceCharges, listing?.brokerageType, roommates]);

  if (basePrice <= 0) return null;

  return (
    <div className="mkt-card-spring bg-white/95 backdrop-blur-sm rounded-3xl border border-teal-200/70 p-5 sm:p-7 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 text-[#0D9488] flex items-center justify-center shrink-0 shadow-2xs">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#14263D]">
              {isRent
                ? "Smart Rent Move-In & Roommate Split Calculator"
                : "Interactive Home Loan EMI & Total Cost Estimator"}
            </h2>
            <p className="text-xs text-slate-500">
              {isRent
                ? "Estimate exact upfront deposit, monthly outflow, and per-person roommate share."
                : "Plan your monthly EMI, down payment, stamp duty, and investment rental yield."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5" />
          {listing?.postedByRole === "Owner" || listing?.brokerageType === "Zero Brokerage"
            ? "₹0 Brokerage Saved"
            : "Instant Financial Breakdown"}
        </span>
      </div>

      {/* SALE MODE: EMI & ACQUISITION CALCULATOR */}
      {!isRent && saleMetrics && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sliders */}
          <div className="lg:col-span-7 space-y-5">
            {/* Down Payment Slider */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">Down Payment ({downPaymentPct}%)</span>
                <span className="text-[#14263D] font-extrabold">
                  {formatInrPrice(saleMetrics.downPayment)}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={80}
                step={5}
                value={downPaymentPct}
                onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                className="w-full accent-[#0D9488] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                <span>10% Min</span>
                <span>Loan Amount: {formatInrPrice(saleMetrics.loanPrincipal)}</span>
                <span>80% Max</span>
              </div>
            </div>

            {/* Interest Rate & Tenure Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600 flex items-center gap-1">
                    <Percent className="w-3.5 h-3.5 text-teal-600" /> Interest Rate
                  </span>
                  <span className="text-[#0D9488] font-extrabold">{interestRate}% p.a.</span>
                </div>
                <input
                  type="range"
                  min={6.5}
                  max={13}
                  step={0.15}
                  value={interestRate}
                  onChange={(e) => setInterestRate(Number(e.target.value))}
                  className="w-full accent-[#0D9488] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                  <span>6.5%</span>
                  <span>Bank Avg ~8.5%</span>
                  <span>13%</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600">Loan Tenure</span>
                  <span className="text-[#14263D] font-extrabold">{tenureYears} Years</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={30}
                  step={1}
                  value={tenureYears}
                  onChange={(e) => setTenureYears(Number(e.target.value))}
                  className="w-full accent-[#0D9488] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                  <span>5 Yrs</span>
                  <span>{tenureYears * 12} Months</span>
                  <span>30 Yrs</span>
                </div>
              </div>
            </div>

            {/* Principal vs Interest Visual Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-teal-700">
                  Principal ({saleMetrics.principalSharePct}%):{" "}
                  {formatInrPrice(saleMetrics.loanPrincipal)}
                </span>
                <span className="text-amber-700">
                  Total Interest ({100 - saleMetrics.principalSharePct}%):{" "}
                  {formatInrPrice(saleMetrics.totalInterest)}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-amber-200 overflow-hidden flex">
                <div
                  style={{ width: `${saleMetrics.principalSharePct}%` }}
                  className="bg-gradient-to-r from-[#0D9488] to-teal-400 h-full transition-all duration-300"
                />
              </div>
            </div>
          </div>

          {/* Right Summary Card (Luminous Light Pastel) */}
          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-amber-50/60 border border-teal-200/80 text-slate-900 p-5 shadow-xs space-y-4">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0D9488]">
                Estimated Monthly EMI
              </span>
              <div className="text-3xl font-black text-[#14263D] mt-0.5 flex items-baseline gap-1">
                <span>₹{saleMetrics.emi.toLocaleString("en-IN")}</span>
                <span className="text-xs font-semibold text-slate-500">/ month</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-teal-100 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Property Price</span>
                <span className="font-bold text-slate-800">{formatInrPrice(basePrice)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Est. Stamp Duty &amp; Reg (~7%)</span>
                <span className="font-bold text-slate-800">{formatInrPrice(saleMetrics.stampDutyAndReg)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Brokerage Estimate</span>
                <span className="font-bold text-emerald-700">
                  {saleMetrics.brokerageEst === 0
                    ? "₹0 (Direct Owner)"
                    : formatInrPrice(saleMetrics.brokerageEst)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-teal-100 text-sm font-extrabold text-[#0D9488]">
                <span>Total On-Road Cost</span>
                <span>{formatInrPrice(saleMetrics.totalAcquisitionCost)}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white/90 border border-teal-100 text-[11px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 flex items-center gap-1 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> Est. Rental Yield
                </span>
                <span className="font-extrabold text-emerald-700">
                  ~₹{saleMetrics.estMonthlyRent.toLocaleString("en-IN")}/mo
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Ideal Household Income</span>
                <span className="font-bold text-[#14263D]">
                  ₹{saleMetrics.recommendedIncome.toLocaleString("en-IN")}+/mo
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RENT MODE: MOVE-IN & ROOMMATE SPLIT CALCULATOR */}
      {isRent && rentMetrics && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#14263D] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0D9488]" /> Split Cost Among Roommates / Family
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0D9488] text-white text-xs font-black">
                  {roommates} {roommates === 1 ? "Person" : "Roommates"}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setRoommates(count)}
                    className={`mkt-btn-shine py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      roommates === count
                        ? "bg-gradient-to-r from-[#0D9488] to-teal-500 text-white border-[#0D9488] shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                    }`}
                  >
                    {count === 1 ? "Solo / Family" : `Split ÷ ${count}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-teal-50/40 border border-teal-100">
                <span className="text-[10px] font-bold uppercase text-slate-500">Monthly Rent</span>
                <p className="text-base font-black text-[#14263D] mt-0.5">
                  ₹{rentMetrics.rent.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-sky-50/40 border border-sky-100">
                <span className="text-[10px] font-bold uppercase text-slate-500">Maintenance</span>
                <p className="text-base font-black text-[#14263D] mt-0.5">
                  {rentMetrics.maintenance > 0
                    ? `₹${rentMetrics.maintenance.toLocaleString("en-IN")}`
                    : "Included"}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100">
                <span className="text-[10px] font-bold uppercase text-slate-500">Refundable Deposit</span>
                <p className="text-base font-black text-[#14263D] mt-0.5">
                  ₹{rentMetrics.deposit.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-[10px] font-bold uppercase text-emerald-700">Brokerage</span>
                <p className="text-base font-black text-emerald-800 mt-0.5">
                  {rentMetrics.brokerage === 0
                    ? "₹0 Free"
                    : `₹${rentMetrics.brokerage.toLocaleString("en-IN")}`}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-amber-50/60 border border-teal-200/80 text-slate-900 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0D9488]">
                  {roommates > 1 ? `Monthly Share Per Person (÷${roommates})` : "Total Monthly Outflow"}
                </span>
                <div className="text-3xl font-black text-[#14263D] mt-0.5">
                  ₹{rentMetrics.perPersonMonthly.toLocaleString("en-IN")}
                  <span className="text-xs font-semibold text-slate-500"> / mo</span>
                </div>
              </div>
              <Wallet className="w-8 h-8 text-[#0D9488] opacity-80" />
            </div>

            <div className="space-y-2 pt-3 border-t border-teal-100 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Total Day-1 Move-In Cash Needed</span>
                <span className="font-extrabold text-amber-700">
                  ₹{rentMetrics.upfrontMoveInCost.toLocaleString("en-IN")}
                </span>
              </div>
              {roommates > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Upfront Cash Per Roommate</span>
                  <span className="font-bold text-[#0D9488]">
                    ₹{rentMetrics.perPersonUpfront.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Min. Lock-In / Lease
                </span>
                <span className="font-bold text-slate-800">{listing?.minLeaseMonths || 11} Months</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium flex items-center gap-1">
                  <IndianRupee className="w-3.5 h-3.5 text-[#0D9488]" /> Comfort Monthly Income
                </span>
                <span className="font-bold text-slate-800">
                  ₹{rentMetrics.recommendedSalary.toLocaleString("en-IN")}+/mo
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
