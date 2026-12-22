import api from "./api";
import { fetchMarketplaceListings } from "./marketplaceService";

function fmtNum(n, decimals = 2) {
    const val = Number(n);
    if (!Number.isFinite(val)) return "0";
    return Number(val.toFixed(decimals)).toLocaleString("en-IN");
}

export function convertPropertyAreaFromSqFt(sqft) {
    const s = Math.max(0, Number(sqft) || 0);
    const wbKatha = s / 720;
    const fullKatha = Math.floor(wbKatha);
    const remChattak = Number(((s - fullKatha * 720) / 45).toFixed(1));
    return {
        sqft: Number(s.toFixed(2)),
        kathaWB: Number(wbKatha.toFixed(4)),
        kathaChattakText:
            fullKatha > 0 && remChattak > 0
                ? `${fullKatha} Katha ${remChattak} Chattak`
                : `${fmtNum(wbKatha, 2)} Katha`,
        satak: Number((s / 435.6).toFixed(4)),
        chattak: Number((s / 45).toFixed(2)),
        bighaWB: Number((s / 14400).toFixed(4)),
        gajSqYd: Number((s / 9).toFixed(2)),
        sqm: Number((s / 10.7639).toFixed(2)),
        acre: Number((s / 43560).toFixed(4)),
        kathaBihar: Number((s / 1361.25).toFixed(4)),
        kathaAssam: Number((s / 2880).toFixed(4)),
        carpetSqft: Math.round(s * 0.78),
        builtUpSqft: Math.round(s * 1.15),
        superBuiltUpSqft: Math.round(s * 1.28)
    };
}

export function tryEvaluatePropertyCalculation(message) {
    const raw = String(message || "").trim();
    const q = raw.toLowerCase();

    // 1. Plot Length × Width calculation: e.g. "40x30 ft", "50 ft by 30 ft", "60 * 40 feet"
    const dimMatch = q.match(
        /(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')?\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|'|sq\.?\s*ft|katha|satak|bigha|plot|land)?/i
    );
    if (
        dimMatch &&
        /\b(ft|feet|foot|plot|land|katha|satak|decimal|bigha|sq|area|size)\b/i.test(q)
    ) {
        const length = Number(dimMatch[1]);
        const width = Number(dimMatch[2]);
        const sqft = length * width;
        const c = convertPropertyAreaFromSqFt(sqft);
        return (
            `**Plot Dimension Calculation (${fmtNum(length)} ft × ${fmtNum(width)} ft)**\n\n` +
            `- **Total Area in Sq.ft**: **${fmtNum(c.sqft)} sq.ft**\n` +
            `- **In Katha (West Bengal @ 720 sq.ft)**: **${fmtNum(c.kathaWB, 2)} Katha** (${c.kathaChattakText})\n` +
            `- **In Satak / Decimal (@ 435.6 sq.ft)**: **${fmtNum(c.satak, 2)} Satak (Decimal)**\n` +
            `- **In Chattak (@ 45 sq.ft)**: **${fmtNum(c.chattak, 2)} Chattak**\n` +
            `- **In Bigha (WB @ 14,400 sq.ft)**: **${fmtNum(c.bighaWB, 3)} Bigha**\n` +
            `- **In Gaj / Sq.yd (@ 9 sq.ft)**: **${fmtNum(c.gajSqYd, 2)} Gaj (sq.yd)**\n` +
            `- **In Square Meters (Sq.m)**: **${fmtNum(c.sqm, 2)} sq.m**\n` +
            `- **Regional Katha**: Bihar = **${fmtNum(c.kathaBihar, 2)} Katha** (1,361.25 sq.ft) • Assam = **${fmtNum(c.kathaAssam, 2)} Katha** (2,880 sq.ft)`
        );
    }

    // 2. Specific numeric unit conversion: e.g. "5 katha in sq ft", "10 satak to katha", "1500 sq ft in katha and satak"
    const unitMatch = q.match(
        /(\d+(?:\.\d+)?)\s*(sq\.?\s*ft|sqft|square\s*feet|square\s*foot|ft2|katha|cottah|kattha|satak|shotok|shatak|decimal|dismil|bigha|chattak|chatak|gaj|sq\.?\s*yd|sqyd|square\s*yard|sq\.?\s*m|sqm|square\s*meter|acre|hectare)s?\b/i
    );
    const hasConversionIntent =
        /\b(katha|cottah|kattha|satak|shotok|shatak|decimal|dismil|bigha|chattak|chatak|gaj|sq\.?\s*yd|acre|hectare|convert|calculation|calculate|how\s+many|how\s+much|into|in\s+sq|to\s+sq|barabar|kitna|koto)\b/i.test(
            q
        );

    if (
        unitMatch &&
        hasConversionIntent &&
        !/\b(under|below|above|bhk|flat\s+in|listings|find|search|show\s+me)\b/i.test(q)
    ) {
        const amount = Number(unitMatch[1]);
        const rawUnit = unitMatch[2].toLowerCase().replace(/\s+/g, "");
        let factor = 1;
        let unitLabel = "Sq.ft";

        if (/katha|cottah|kattha/.test(rawUnit)) {
            factor = 720;
            unitLabel = "Katha (West Bengal)";
        } else if (/satak|shotok|shatak|decimal|dismil/.test(rawUnit)) {
            factor = 435.6;
            unitLabel = "Satak (Decimal)";
        } else if (/bigha/.test(rawUnit)) {
            factor = 14400;
            unitLabel = "Bigha (West Bengal)";
        } else if (/chattak|chatak/.test(rawUnit)) {
            factor = 45;
            unitLabel = "Chattak";
        } else if (/gaj|yd|yard/.test(rawUnit)) {
            factor = 9;
            unitLabel = "Gaj (Sq.yd)";
        } else if (/sqm|sq\.m|meter/.test(rawUnit)) {
            factor = 10.7639;
            unitLabel = "Sq.m";
        } else if (/acre/.test(rawUnit)) {
            factor = 43560;
            unitLabel = "Acre";
        } else if (/hectare/.test(rawUnit)) {
            factor = 107639;
            unitLabel = "Hectare";
        }

        const sqft = amount * factor;
        const c = convertPropertyAreaFromSqFt(sqft);

        return (
            `**Property Area Conversion for ${fmtNum(amount)} ${unitLabel}**\n\n` +
            `- **Square Feet (Sq.ft)**: **${fmtNum(c.sqft)} sq.ft**\n` +
            `- **Katha (West Bengal @ 720 sq.ft)**: **${fmtNum(c.kathaWB, 2)} Katha** (${c.kathaChattakText})\n` +
            `- **Satak / Decimal (@ 435.6 sq.ft)**: **${fmtNum(c.satak, 2)} Satak (Decimal)**\n` +
            `- **Chattak (@ 45 sq.ft)**: **${fmtNum(c.chattak, 2)} Chattak**\n` +
            `- **Bigha (WB @ 14,400 sq.ft)**: **${fmtNum(c.bighaWB, 3)} Bigha**\n` +
            `- **Gaj / Square Yards (@ 9 sq.ft)**: **${fmtNum(c.gajSqYd, 2)} Gaj (sq.yd)**\n` +
            `- **Square Meters (Sq.m)**: **${fmtNum(c.sqm, 2)} sq.m**\n` +
            `- **Acres (@ 43,560 sq.ft)**: **${fmtNum(c.acre, 4)} Acre**\n` +
            `- **Apartment Area Equivalents**: Est. Carpet Area (~78%) = **${fmtNum(c.carpetSqft)} sq.ft** • Super Built-Up (+25% loading) = **${fmtNum(c.superBuiltUpSqft)} sq.ft**\n` +
            `- **Regional Katha**: Bihar = **${fmtNum(c.kathaBihar, 2)} Katha** (1,361.25 sq.ft) • Assam = **${fmtNum(c.kathaAssam, 2)} Katha** (2,880 sq.ft)`
        );
    }

    // 3. Reference table when user asks about Katha / Satak / Chattak / Bigha / Sq.ft formulas
    if (
        /\b(katha|cottah|kattha|satak|shotok|shatak|decimal|dismil|bigha|chattak|gaj|carpet\s+area|super\s+built|land\s+calculation|area\s+calculation)\b/i.test(
            q
        ) &&
        !/\b(find|search|show\s+properties|listings)\b/i.test(q)
    ) {
        return (
            `**Property & Land Measurement Reference (Sq.ft, Katha, Satak, Bigha, Chattak)**\n\n` +
            `- **1 Katha (West Bengal / Kolkata)** = **720 sq.ft** = **16 Chattak** = **1.6529 Satak (Decimal)** = **80 Gaj (sq.yd)** = **66.89 sq.m**\n` +
            `- **1 Satak (Shotok / Decimal / Dismil)** = **435.6 sq.ft** = **0.605 Katha (WB)** = **9.68 Chattak** = **48.4 Gaj (sq.yd)** = **40.47 sq.m**\n` +
            `- **1 Chattak (WB)** = **45 sq.ft** = **5 Gaj (sq.yd)** (16 Chattak = 1 Katha)\n` +
            `- **1 Bigha (WB)** = **20 Katha** = **33.06 Satak (Decimal)** = **14,400 sq.ft** = **1,600 Gaj**\n` +
            `- **1 Acre** = **100 Satak (Decimal)** = **60.5 Katha (WB)** = **3.025 Bigha** = **43,560 sq.ft**\n` +
            `- **1 Gaj (Sq.yd)** = **9 sq.ft** • **1 Sq.m** = **10.7639 sq.ft**\n` +
            `- **Regional Katha**: Bihar = **1,361.25 sq.ft** • Assam = **2,880 sq.ft**\n` +
            `- **Apartment Area**: **Carpet Area** ≈ 75–80% of Super Built-Up Area; **Built-Up Area** ≈ Carpet Area + 15%.\n\n` +
            `Type any value like **"3 katha in sq ft"**, **"8 satak to katha"**, or **"45x30 ft plot"** to calculate instantly!`
        );
    }

    return null;
}

function buildSmartAdvisoryReply(message) {
    const calcReply = tryEvaluatePropertyCalculation(message);
    if (calcReply) return calcReply;

    const q = String(message || "").toLowerCase();
    if (/sarfaesi/i.test(q)) {
        return "**SARFAESI Act (2002)** empowers banks and financial institutions in India to auction residential or commercial properties when a borrower defaults on a secured loan.\n\n- **Official Bank Notice**: Every auction has a Reserve Price, EMD (Earnest Money Deposit, usually 10%), and inspection window.\n- **Direct Bank Payment**: EMD and sale proceeds are paid directly to the auctioning bank.";
    }
    if (/physical.*symbolic|symbolic.*physical|possession/i.test(q)) {
        return "Here is the difference between **Physical** and **Symbolic** possession:\n\n- **Physical Possession**: The bank already holds the keys and vacant possession of the property — faster handover after sale confirmation.\n- **Symbolic Possession**: The bank has taken legal possession under SARFAESI, while physical handover may follow formal DM/CMM order.";
    }
    if (/emd|how do i buy|auction process|bid/i.test(q)) {
        return "How to participate in a **Bidwallah Bank Auction**:\n\n1. **Shortlist a Property** in the **Buy Auction Property** section and review the official Sale Notice.\n2. **Inspect the Property** on the scheduled inspection date.\n3. **Submit KYC & EMD (typically 10%)** before the EMD deadline.\n4. **Bid Online** on the auction date — if you win, pay 25% (including EMD) within 24 hours and the balance 75% within 15–30 days.";
    }
    if (/rent|pg|hostel|flat|house|office|shop|tenant|owner/i.test(q)) {
        return "Looking to **Rent a Property** on Bidwallah?\n\n- Browse **Flats & Houses**, **PG & Rooms**, or **Offices & Shops** in the **Rent Property** section.\n- Click **Chat with Owner** on any rental card to message the owner or agent directly.\n- Click **Apply for Rent** to submit a rental application or schedule a property visit.";
    }
    return "Welcome to the **Bidwallah Property Advisory Desk**!\n\n- **Area & Land Calculator**: Convert **Sq.ft, Katha, Satak (Decimal), Bigha, Chattak, Gaj & Acre** (e.g., *\"5 katha in sq ft\"* or *\"10 satak to katha\"*).\n- **Rent Property Section** (`/rent-property`): Browse verified **Flats & Houses**, **PG & Rooms**, and **Offices & Shops** for monthly rent.\n- **Buy Fresh Property** (`/fresh-properties`): Admin-verified fresh properties for direct purchase.\n- **Buy Auction Property** (`/properties`): Verified bank auction listings across India.";
}

/**
 * Bidwallah AI Assistant API
 * history: [{ role: "user" | "assistant", text }]
 * returns { reply, properties: [{ id, title, priceText, location, type, bank, possession, auctionDate, image }] }
 */
export async function sendChatMessage(message, history = [], currentPropertyId) {
    // If the user is asking a direct unit/area conversion (ft, katha, satak, bigha, chattak, plot dimension),
    // compute exact numbers immediately so there is zero latency or rounding hallucination.
    const instantCalc = tryEvaluatePropertyCalculation(message);
    if (instantCalc) {
        return {
            success: true,
            reply: instantCalc,
            properties: []
        };
    }

    try {
        const response = await api.post(
            "/chat",
            { message, history, currentPropertyId },
            { timeout: 60000 }
        );
        return response.data;
    } catch {
        let properties = [];
        try {
            const mkt = await fetchMarketplaceListings({ listingType: "Rent", limit: 3 });
            properties = (mkt?.data || []).slice(0, 3).map((item) => ({
                id: item.slug || item._id,
                title: item.title,
                priceText: `₹${Number(item.monthlyRent || item.price || 0).toLocaleString("en-IN")}/mo`,
                location: `${item.locality || ""}, ${item.city || "Kolkata"}`,
                type: item.subType || "Rental",
                bank: item.ownerName || "Verified Owner",
                possession: "For Rent",
                image: item.coverPhoto || item.photos?.[0] || "/properties/residential-flat.jpg"
            }));
        } catch {}
        return {
            success: true,
            reply: buildSmartAdvisoryReply(message),
            properties
        };
    }
}

export async function fetchChatStatus() {
    try {
        const response = await api.get("/chat/status");
        if (response.data?.enabled) return response.data;
        return { success: true, enabled: true, mode: "advisory" };
    } catch {
        return { success: true, enabled: true, mode: "advisory" };
    }
}
