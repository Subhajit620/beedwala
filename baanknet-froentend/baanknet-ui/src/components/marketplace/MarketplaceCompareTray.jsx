import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Scale,
  X,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import {
  getComparedMarketplaceItems,
  toggleCompareMarketplaceItem,
  clearComparedMarketplaceItems,
  formatInrPrice,
} from "../../services/marketplaceService";

export default function MarketplaceCompareTray() {
  const [items, setItems] = useState(() => getComparedMarketplaceItems());
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const sync = () => setItems(getComparedMarketplaceItems());
    window.addEventListener("bw:marketplace-compare-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("bw:marketplace-compare-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const bestHighlights = useMemo(() => {
    if (items.length < 2) return { lowestPriceId: null, largestAreaId: null };
    let lowestPrice = Infinity;
    let lowestPriceId = null;
    let largestArea = 0;
    let largestAreaId = null;

    items.forEach((p) => {
      const price = Number(p.price || p.monthlyRent || p.askingPrice || 0);
      const area = Number(p.builtUpArea || p.carpetArea || 0);
      if (price > 0 && price < lowestPrice) {
        lowestPrice = price;
        lowestPriceId = String(p._id);
      }
      if (area > largestArea) {
        largestArea = area;
        largestAreaId = String(p._id);
      }
    });

    return { lowestPriceId, largestAreaId };
  }, [items]);

  if (items.length === 0) return null;

  return (
    <>
      {/* Floating Bottom Comparison Bar (Stacked cleanly above mobile bottom bars) */}
      <div className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-4xl rounded-2xl bg-white/95 backdrop-blur-xl border border-teal-300 text-slate-900 p-2.5 sm:px-5 sm:py-3.5 shadow-2xl flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar max-w-full">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#0D9488] to-teal-500 flex items-center justify-center text-white shadow-xs">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-900">
                Compare Rentals ({items.length}/4)
              </p>
              <p className="hidden xs:block text-[10px] text-teal-700 font-semibold">
                Select at least 2 listings to compare side-by-side
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {items.map((item) => (
              <div
                key={item._id}
                className="flex items-center gap-1.5 bg-teal-50/80 border border-teal-200 rounded-xl pl-1.5 pr-2 py-1 shrink-0"
              >
                <img
                  src={item.coverPhoto || item.photos?.[0] || "/properties/residential-flat.jpg"}
                  alt={item.title}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover"
                />
                <span className="text-[11px] font-bold text-slate-800 max-w-[85px] sm:max-w-[110px] truncate">
                  {item.title}
                </span>
                <button
                  type="button"
                  onClick={() => toggleCompareMarketplaceItem(item)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Remove"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => clearComparedMarketplaceItems()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> <span className="hidden xs:inline">Clear</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mkt-btn-shine inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-[#0D9488] to-teal-500 text-white text-xs font-black shadow-md cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Compare Now ({items.length})</span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 sm:px-7 bg-[#14263D] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center">
                  <Scale className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Side-by-Side Property Comparison Matrix
                  </h2>
                  <p className="text-xs text-slate-300">
                    Compare price, area, configuration, furnishing, brokerage, and amenities
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Matrix Table */}
            <div className="flex-1 overflow-auto p-4 sm:p-6">
              <table className="w-full border-collapse min-w-[680px]">
                <thead>
                  <tr>
                    <th className="w-44 text-left p-3 bg-slate-50 rounded-tl-2xl text-xs font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      Feature / Spec
                    </th>
                    {items.map((prop) => {
                      const isBestPrice = String(prop._id) === bestHighlights.lowestPriceId;
                      const isLargestArea = String(prop._id) === bestHighlights.largestAreaId;
                      return (
                        <th
                          key={prop._id}
                          className="p-3 bg-slate-50 border-b border-l border-slate-200 align-top text-left"
                        >
                          <div className="relative">
                            <img
                              src={
                                prop.coverPhoto ||
                                prop.photos?.[0] ||
                                "/properties/residential-flat.jpg"
                              }
                              alt={prop.title}
                              className="w-full h-32 rounded-xl object-cover border border-slate-200 mb-2.5"
                            />
                            <button
                              type="button"
                              onClick={() => toggleCompareMarketplaceItem(prop)}
                              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                              title="Remove from comparison"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <div className="flex flex-wrap gap-1 mb-1.5">
                              {isBestPrice && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                  Lowest Price
                                </span>
                              )}
                              {isLargestArea && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                                  <Sparkles className="w-2.5 h-2.5 inline mr-0.5" />
                                  Largest Space
                                </span>
                              )}
                            </div>
                            <Link
                              to={`/marketplace/${prop.slug || prop._id}`}
                              onClick={() => setModalOpen(false)}
                              className="text-sm font-extrabold text-[#14263D] hover:text-[#0D9488] line-clamp-2"
                            >
                              {prop.title}
                            </Link>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                              <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                              {prop.locality}, {prop.city}
                            </p>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-200">
                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Listing Mode &amp; Price
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200 font-black text-base text-[#0D9488]">
                        <span className="block text-[10px] uppercase font-extrabold text-slate-400">
                          For {prop.listingType}
                        </span>
                        {formatInrPrice(
                          prop.price || prop.monthlyRent || prop.askingPrice,
                          prop.listingType === "Rent"
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Category &amp; Subtype
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200 font-semibold text-slate-800">
                        {prop.category} • {prop.subType}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Configuration
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200 font-bold text-slate-800">
                        {prop.bhk > 0 ? `${prop.bhk} BHK` : "Commercial / Plot"} •{" "}
                        {prop.bathrooms || 1} Bath
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Built-Up / Carpet Area
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200 font-bold text-slate-800">
                        {prop.builtUpArea ? `${prop.builtUpArea} sq.ft.` : "—"}
                        {prop.carpetArea ? ` (Carpet: ${prop.carpetArea} sq.ft.)` : ""}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Price per Sq.Ft.
                    </td>
                    {items.map((prop) => {
                      const p = Number(prop.price || prop.monthlyRent || 0);
                      const a = Number(prop.builtUpArea || prop.carpetArea || 0);
                      const ppsf = p > 0 && a > 0 ? Math.round(p / a) : 0;
                      return (
                        <td key={prop._id} className="p-3 border-l border-slate-200 font-semibold text-slate-700">
                          {ppsf > 0 ? `₹${ppsf.toLocaleString("en-IN")} / sq.ft.` : "—"}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Furnishing &amp; Facing
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200 text-slate-700">
                        <strong>{prop.furnishing || "Semi-Furnished"}</strong> • Facing:{" "}
                        {prop.facing || "East"}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Listed By &amp; Brokerage
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200">
                        <span className="font-bold text-slate-800">
                          {prop.postedByRole || "Owner"} ({prop.ownerName})
                        </span>
                        <span className="block text-[11px] text-emerald-700 font-semibold">
                          {prop.postedByRole === "Owner" || prop.brokerageType === "Zero Brokerage"
                            ? "Zero Brokerage"
                            : prop.brokerageType || "Standard"}
                        </span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Verification &amp; Parking
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          {prop.isVerified && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <ShieldCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                          <span className="text-slate-600">
                            Parking: {prop.parking || "Covered"}
                          </span>
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">
                      Key Amenities
                    </td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200">
                        <div className="flex flex-wrap gap-1">
                          {(prop.amenities || []).slice(0, 5).map((am) => (
                            <span
                              key={am}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                            >
                              <CheckCircle2 className="w-3 h-3 text-teal-600" /> {am}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-slate-600 bg-slate-50/60">Action</td>
                    {items.map((prop) => (
                      <td key={prop._id} className="p-3 border-l border-slate-200">
                        <Link
                          to={`/marketplace/${prop.slug || prop._id}`}
                          onClick={() => setModalOpen(false)}
                          className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#14263D] hover:bg-[#0D9488] text-white font-bold text-xs transition"
                        >
                          <span>Inspect &amp; Contact</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
