import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
    BookOpen,
    MapPin,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ArrowRight,
    Calculator,
    ShieldCheck,
    ExternalLink,
    Landmark,
    Building2
} from "lucide-react";
import SeoHead, { SITE_URL } from "../components/SeoHead";

const BANGALORE_FAQS = [
    {
        q: "1. Where can I find a bank auction property in Bangalore today?",
        a: "Check BidWallah or BAANKNET, then confirm bidding deadlines with the bank."
    },
    {
        q: "2. How do I find bank auction properties near me?",
        a: "Search by PIN code, locality or apartment name."
    },
    {
        q: "3. Can I get a home loan for an auction flat?",
        a: "Yes, if your lender approves the flat and releases funds before the payment deadline."
    },
    {
        q: "4. Are bank auction properties in Bengaluru always cheaper than resale homes?",
        a: "No, higher bids, repairs and delays can erase any savings."
    },
    {
        q: "5. How do I check 2027 dates for bank auction properties in Bangalore?",
        a: "Confirm the auction date in the bank’s latest sale notice or amendment."
    }
];

const TOC_ITEMS = [
    { id: "find-latest", label: "Where to Find Latest Listings" },
    { id: "compare-properties", label: "How to Compare Bank Auctions" },
    { id: "horamavu-example", label: "Horamavu Case Study & Deposit Math" },
    { id: "sarfaesi-checks", label: "SARFAESI, Possession & Khata Checks" },
    { id: "bid-limit", label: "How to Set Your Bid Limit" },
    { id: "join-eauction", label: "How to Join an Online E-Auction" },
    { id: "bangalore-faqs", label: "Bangalore Auction FAQs" }
];

export default function BangaloreAuctionGuide() {
    const [openFaq, setOpenFaq] = useState(0);

    const canonicalPath = "/bank-auction-properties-bangalore";
    const pageUrl = `${SITE_URL}${canonicalPath}`;

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                headline: "Bank Auction Properties in Bangalore 2027: A Buyer’s Guide",
                description:
                    "Buying bank auction properties in Bangalore? Compare reserve prices, check possession, calculate your deposit and avoid costly mistakes before bidding.",
                url: pageUrl,
                mainEntityOfPage: {
                    "@type": "WebPage",
                    "@id": pageUrl
                },
                author: {
                    "@type": "Organization",
                    name: "BidWallah",
                    url: `${SITE_URL}/`
                },
                publisher: {
                    "@type": "Organization",
                    name: "BidWallah",
                    logo: {
                        "@type": "ImageObject",
                        url: `${SITE_URL}/logo.jpg`
                    }
                },
                inLanguage: "en-IN",
                datePublished: "2026-12-31",
                dateModified: "2026-12-31"
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
                    { "@type": "ListItem", position: 2, name: "Bank Auction Properties", item: `${SITE_URL}/properties` },
                    {
                        "@type": "ListItem",
                        position: 3,
                        name: "Bank Auction Properties in Bangalore 2027 Buyer’s Guide",
                        item: pageUrl
                    }
                ]
            },
            {
                "@type": "FAQPage",
                mainEntity: BANGALORE_FAQS.map((item) => ({
                    "@type": "Question",
                    name: item.q.replace(/^\d+\.\s*/, ""),
                    acceptedAnswer: {
                        "@type": "Answer",
                        text: item.a
                    }
                }))
            }
        ]
    };

    return (
        <main className="min-h-screen bg-slate-50 py-8 sm:py-12">
            <SeoHead
                title="Bank Auction Properties in Bangalore 2027 Buyer’s Guide | BidWallah"
                description="Buying bank auction properties in Bangalore? Compare reserve prices, check possession, calculate your deposit and avoid costly mistakes before bidding."
                canonicalPath={canonicalPath}
                type="article"
                jsonLd={jsonLd}
            />

            <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                {/* Semantic Breadcrumb */}
                <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <Link to="/" className="hover:text-amber-600 transition">Home</Link>
                    <span aria-hidden="true">/</span>
                    <Link to="/properties" className="hover:text-amber-600 transition">Bank Auction Properties</Link>
                    <span aria-hidden="true">/</span>
                    <span className="font-semibold text-slate-800" aria-current="page">
                        Bangalore 2027 Buyer’s Guide
                    </span>
                </nav>

                {/* Hero Header */}
                <header className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs mb-8">
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800">
                            <BookOpen size={13} />
                            <span>2027 Buyer’s Guide</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            <MapPin size={12} className="text-red-500" />
                            <span>Bangalore / Bengaluru, Karnataka</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            <Calendar size={12} className="text-slate-500" />
                            <span>Updated for 2027 Auctions</span>
                        </span>
                    </div>

                    <h1 className="text-2xl xs:text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
                        Bank Auction Properties in Bangalore 2027: A Buyer’s Guide
                    </h1>

                    <div className="mt-5 space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                        <p>
                            You’ve found a two-bedroom flat close to work. The bank wants bids starting at{" "}
                            <strong className="text-slate-900">₹52 lakh</strong>. A similar flat in the same building is
                            advertised for <strong className="text-slate-900">₹65 lakh</strong>. Would you bid?
                        </p>
                        <p>
                            Before you start planning where the sofa will go, make one phone call. Ask the bank’s
                            authorised officer, <em>“Can I see the inside of the flat, and who has the keys?”</em>
                        </p>
                        <p>
                            The answer could change what you’re willing to pay. It might even settle whether you should
                            bid at all.
                        </p>
                        <p>
                            The best way to compare <strong>bank auction properties in Bangalore</strong> is to work
                            backwards from the day you want to move in. Find out when you could get possession, how much
                            cash you’ll need at short notice and what the place will cost once it’s ready to use.
                        </p>
                        <p>
                            If you’re ready to start looking, pick two or three homes you’d consider buying. Then use the
                            checks below to decide which ones deserve a{" "}
                            <Link to="/" className="font-bold text-amber-700 underline decoration-amber-400 underline-offset-2 hover:text-amber-600">
                                site visit
                            </Link>
                            .
                        </p>
                    </div>

                    {/* Quick Jump Table of Contents */}
                    <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                            In This Guide
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm font-semibold text-slate-700">
                            {TOC_ITEMS.map((item) => (
                                <li key={item.id}>
                                    <a
                                        href={`#${item.id}`}
                                        className="inline-flex items-center gap-1.5 hover:text-amber-700 transition"
                                    >
                                        <ArrowRight size={13} className="text-amber-500 shrink-0" />
                                        <span>{item.label}</span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                </header>

                {/* Main Article Content */}
                <div className="space-y-8">
                    {/* Section 1 */}
                    <section id="find-latest" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            Where to Find the Latest Bank Auction Properties in Bangalore
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                Start with a neighbourhood you know well enough to judge a price. If you rent in Horamavu,
                                for example, you probably already know which streets flood after heavy rain, where parking
                                gets tight and how long the school run takes.
                            </p>
                            <p>
                                Search under both city names. A bank may use <strong>Bangalore</strong> in a branch address
                                and <strong>Bengaluru</strong> in the property description. When looking for the latest bank
                                auction properties in Bengaluru, try the apartment name, PIN code and a nearby locality as
                                well.
                            </p>
                            <p>
                                For public sector bank listings, check <strong>BAANKNET</strong>. The Ministry of Finance
                                describes it as a common platform for auction properties from public sector banks.
                            </p>
                            <p>
                                Found a property for auction by bank in Bangalore on a listing site? Open the original sale
                                notice and match the flat or site number, property description, branch and auction date.
                                Check for a revised notice, postponement or cancellation before transferring money.
                            </p>
                            <p>
                                Look at the deposit deadline first. An auction scheduled for Friday may require you to
                                complete registration and submit your earnest money deposit (EMD) earlier in the week. If
                                that deadline has passed, you could spend hours researching a flat you can’t bid on.
                            </p>
                            <p>
                                For upcoming bank auction properties in Bangalore, save three dates in your calendar as soon
                                as you shortlist a home. Mark the <strong>inspection</strong>, the{" "}
                                <strong>EMD deadline</strong> and the <strong>bidding window</strong>. Leave enough time
                                between the inspection and the deposit for your lawyer to review the papers.
                            </p>
                        </div>
                    </section>

                    {/* Section 2 */}
                    <section id="compare-properties" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            How to Compare Properties for Auction in Bangalore by Banks
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                Imagine you work near ITPL and have shortlisted two flats described as being in Whitefield.
                                One is a short walk from the office gate. The other needs a bus ride and a change at a busy
                                junction. How much would you pay to avoid that journey twice a day?
                            </p>
                            <p>
                                Try the commute at the time you’d actually travel. If you’re comparing a home in Electronic
                                City Phase 1 with one across Hosur Road, drive from the apartment gate to your workplace. A
                                map pin alone tells you little about the turn you’ll have to make every morning.
                            </p>
                            <p>
                                Next, look for recent sales in the same building or layout. An owner’s asking price is
                                useful, but a completed sale tells you more about what buyers have agreed to pay. Ask a
                                local property professional for comparable transactions and check what each price included.
                            </p>
                            <p>
                                When comparing bank auction properties in Bangalore, put the areas on the same basis. A
                                1,200 sq ft super built-up area and a 1,200 sq ft carpet area describe very different
                                amounts of usable space. Ask for the floor plan if the notice gives only one measurement.
                            </p>
                            <p>
                                <strong>For a flat</strong>, check the floor, lift access, water supply and parking rights.
                                Ask the association whether owners have approved a major expense, such as replacing the
                                lifts. Find out how much the owner of that particular flat would owe.
                            </p>
                            <p>
                                <strong>For an independent house</strong>, take an engineer if you see large cracks, damp
                                walls or an extra floor. Ask your lawyer to compare the building you walked through with the
                                sanctioned plan.
                            </p>
                            <p>
                                <strong>For a plot</strong>, get the boundaries measured and verify legal access to the
                                road. A path across a neighbour’s land may look convenient during a visit. Verify your
                                access rights in writing.
                            </p>
                        </div>
                    </section>

                    {/* Section 3 */}
                    <section id="horamavu-example" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
                            <Landmark size={15} />
                            <span>Real Payment Math</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            What a Horamavu Bank Auction Property in Bangalore Can Teach You
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                A Canara Bank sale notice from June 2023 gives a useful example of how the numbers work. It
                                covered a second-floor flat in Horamavu, Bengaluru. This is a historical example, and the
                                notice gives no indication of what the flat would be worth today.
                            </p>
                            <p>
                                The bank set the reserve price at <strong>₹51,95,000</strong>. It asked for an EMD of{" "}
                                <strong>₹5,19,500</strong> and allowed bids to rise in multiples of{" "}
                                <strong>₹10,000</strong>.
                            </p>
                            <p>
                                Suppose you had won at <strong>₹56 lakh</strong>. Under that notice, the immediate payment
                                had to bring your total deposit to 25% of the sale price. That comes to{" "}
                                <strong>₹14 lakh</strong>.
                            </p>
                            <p>
                                You’d already have paid <strong>₹5,19,500</strong>. You’d therefore need another{" "}
                                <strong>₹8,80,500</strong> immediately, followed by <strong>₹42 lakh</strong> within 15
                                days of sale confirmation under those terms.
                            </p>

                            {/* Visual Payment Breakdown Card */}
                            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 my-2">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900 mb-3">
                                    Sample Payment Timeline (Winning Bid: ₹56,00,000)
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                                    <div className="rounded-xl bg-white border border-amber-200/70 p-3.5">
                                        <span className="text-slate-500 block">1. Before Auction (EMD 10%)</span>
                                        <strong className="text-slate-900 text-base font-black">₹5,19,500</strong>
                                    </div>
                                    <div className="rounded-xl bg-white border border-amber-200/70 p-3.5">
                                        <span className="text-slate-500 block">2. Immediate Top-Up (to 25%)</span>
                                        <strong className="text-slate-900 text-base font-black">₹8,80,500</strong>
                                    </div>
                                    <div className="rounded-xl bg-white border border-amber-200/70 p-3.5">
                                        <span className="text-slate-500 block">3. Within 15 Days (75%)</span>
                                        <strong className="text-slate-900 text-base font-black">₹42,00,000</strong>
                                    </div>
                                </div>
                            </div>

                            <p>
                                You could have enough savings to enter the auction and still be several lakh short when you
                                win.
                            </p>
                            <p>
                                For bank auction properties in Bangalore, calculate the deposit at your maximum bid. Use the
                                payment schedule in the notice you’re considering, because another sale may have different
                                terms. Ask your lender to confirm when it can release the funds against that specific
                                property.
                            </p>
                        </div>
                    </section>

                    {/* Section 4 */}
                    <section id="sarfaesi-checks" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                            <ShieldCheck size={15} />
                            <span>Legal &amp; Possession Due Diligence</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            What to Check Before Buying SARFAESI Auction Properties in Bangalore
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                You’ll often see bank seized properties in Bangalore advertised with a photograph of the
                                building and a short description. That photo tells you very little about who lives inside or
                                what the bank can hand over after payment.
                            </p>
                            <p>
                                Many such sales take place under the <strong>SARFAESI Act</strong>, which allows secured
                                creditors to enforce their security interest when the applicable legal conditions are met.
                                The term <strong>NPA</strong> means non-performing asset. When you see NPA properties for
                                sale in Bangalore, the label describes the loan account. It says nothing about the condition
                                of the kitchen, the wiring or the title.
                            </p>
                            <p>
                                <strong>Start with possession.</strong> If the notice says <em>symbolic possession</em>,
                                someone may still occupy the property. Ask who is there, whether the bank has started
                                proceedings to obtain physical possession and what the buyer would need to do after the
                                sale.
                            </p>
                            <p>
                                If the bank reports <em>physical possession</em>, ask to see the actual unit. Confirm
                                whether it’s vacant, who holds the keys and how the handover will work. Get the bank’s
                                response in writing, especially if you’re paying rent while you wait.
                            </p>
                            <p>
                                <strong>Check the property records.</strong> Ask an independent Karnataka property lawyer to
                                trace the ownership history and review the title deeds, sale notice, property schedule and
                                any pending disputes. Ask which original documents the bank holds and what you’ll receive
                                after payment.
                            </p>
                            <p>
                                You can use{" "}
                                <a
                                    href="https://igr.karnataka.gov.in/119/about-kaveri-online-services/en"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-amber-700 underline decoration-amber-400 underline-offset-2 hover:text-amber-600"
                                >
                                    <span>Karnataka’s Kaveri services</span>
                                    <ExternalLink size={13} />
                                </a>{" "}
                                to look into registration records and the encumbrance certificate (EC). Have your lawyer
                                confirm that the search covers the right property identifiers and period. A clean EC alone
                                cannot answer every question about ownership or litigation.
                            </p>
                            <p>
                                Compare the municipal property record, often called the <strong>khata</strong>, with the tax
                                receipts and deed. If a site in Yelahanka has an old number in one document and a new number
                                in another, ask for the record connecting them.
                            </p>
                            <p>
                                <strong>Get a written list of dues.</strong> Ask about property tax, maintenance,
                                electricity and water bills. Have your lawyer establish which amounts you may need to pay.
                                If the bank says it knows of no dues, check separately with the association and relevant
                                authorities.
                            </p>
                        </div>
                    </section>

                    {/* Section 5 */}
                    <section id="bid-limit" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
                            <Calculator size={15} />
                            <span>Bidding Discipline</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            How to Set a Bid Limit for Bank Auction Properties in Bangalore
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                Imagine a comparable, ready-to-move flat would cost you <strong>₹68 lakh</strong> including
                                purchase expenses. You’d like to save at least <strong>₹4 lakh</strong> to make the extra
                                work and uncertainty worthwhile.
                            </p>
                            <p>
                                That gives you an all-in budget of <strong>₹64 lakh</strong>. Now deduct the costs you
                                expect to pay outside the winning bid:
                            </p>

                            <ul className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-800">
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                    <span>Allow <strong>₹4.5 lakh</strong> for estimated registration, stamp duty and professional expenses.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                    <span>Set aside <strong>₹2 lakh</strong> for repairs based on a contractor’s estimate.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                    <span>Keep <strong>₹1 lakh</strong> for additional rent during the wait for possession.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                    <span>Reserve <strong>₹50,000</strong> for other verified expenses.</span>
                                </li>
                            </ul>

                            <p>
                                Your maximum bid comes to <strong>₹56 lakh</strong>. These figures illustrate a budget. Get
                                current charges and written quotes for your own purchase, then recalculate any costs that
                                vary with the final bid.
                            </p>
                            <p>
                                What if the next valid bid is <strong>₹56.1 lakh</strong>? That’s the moment to close the
                                bidding screen. You decided what the flat was worth when you had time to think. Another
                                bidder may have cheaper financing, fewer repairs in mind or somewhere to live rent-free.
                            </p>
                            <p>
                                If you can’t estimate a major expense, such as the cost of resolving an occupancy dispute,
                                leave the property off your shortlist until you have a clearer answer.
                            </p>
                        </div>
                    </section>

                    {/* Section 6 */}
                    <section id="join-eauction" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs space-y-4">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            How to Join an Online Bank Property Auction in Bangalore
                        </h2>
                        <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                            <p>
                                Use the bidding portal named in the latest bank notice. For a bank property e-auction in
                                Bangalore, follow these steps:
                            </p>
                            <ol className="space-y-3 list-decimal list-inside marker:font-black marker:text-amber-600">
                                <li>
                                    <strong>Register early.</strong> Complete the portal’s identity checks and confirm that
                                    the bidder’s name matches the intended buyer’s documents. Ask about joint bidding in
                                    advance if you’re buying with your spouse.
                                </li>
                                <li>
                                    <strong>Verify the payment instructions.</strong> Call the branch using contact details
                                    obtained independently from the bank’s website. Confirm the auction reference and EMD
                                    process. Avoid sending money to a personal account shared over WhatsApp.
                                </li>
                                <li>
                                    <strong>Confirm eligibility to bid.</strong> Keep your payment receipt and check that
                                    the portal shows you can participate in the correct auction. Resolve any mismatch with
                                    the help desk while there’s still time.
                                </li>
                                <li>
                                    <strong>Check the bidding rules.</strong> Note the minimum increment and whether a late
                                    bid extends the closing time. Keep your maximum figure beside you and check each amount
                                    before submitting it.
                                </li>
                                <li>
                                    <strong>Save the result.</strong> If you’re the highest bidder, follow the bank’s
                                    written instructions for payment and sale confirmation. Missing a deadline can put your
                                    deposit at risk. If you don’t win, track the refund under the stated terms.
                                </li>
                            </ol>
                            <p>
                                After full payment, follow up with the bank about the sale certificate, original documents
                                and handover. Ask your lawyer to guide you through the applicable registration, stamp duty
                                and property record updates.
                            </p>
                        </div>
                    </section>

                    {/* Section 7: FAQs */}
                    <section id="bangalore-faqs" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-xs">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-5">
                            FAQs About Bank Auction Properties in Bangalore
                        </h2>
                        <div className="space-y-3">
                            {BANGALORE_FAQS.map((faq, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <div
                                        key={faq.q}
                                        className={`rounded-2xl border transition overflow-hidden ${
                                            isOpen
                                                ? "border-amber-300 bg-amber-50/40"
                                                : "border-slate-200 bg-white hover:border-slate-300"
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                            className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                                        >
                                            <span className="text-sm sm:text-base font-bold text-slate-900">
                                                {faq.q}
                                            </span>
                                            <ChevronDown
                                                size={18}
                                                className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                                                    isOpen ? "rotate-180 text-amber-600" : ""
                                                }`}
                                            />
                                        </button>
                                        {isOpen && (
                                            <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-sm text-slate-700 leading-relaxed border-t border-amber-200/60 pt-3">
                                                {faq.a}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* Closing CTA */}
                    <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-10 shadow-lg border border-slate-800">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="space-y-2 max-w-2xl">
                                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                                    <Building2 size={14} />
                                    <span>Start Your Shortlist</span>
                                </div>
                                <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                                    Ready to shortlist a home in Bangalore?
                                </h2>
                                <p className="text-sm text-slate-300 leading-relaxed">
                                    <Link
                                        to="/properties?city=Bengaluru"
                                        className="font-bold text-amber-400 underline underline-offset-2 hover:text-amber-300"
                                    >
                                        Explore bank auction properties in Bangalore on BidWallah
                                    </Link>
                                    . Choose one property near your preferred location, download the bank’s notice and book
                                    an inspection. Once you’ve seen the home, you’ll have a much better idea of what you’d
                                    pay for it.
                                </p>
                            </div>
                            <Link
                                to="/properties?city=Bengaluru"
                                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 px-6 py-3.5 text-sm font-black text-slate-950 transition shrink-0"
                            >
                                <span>Explore Bangalore Auctions</span>
                                <ArrowRight size={16} />
                            </Link>
                        </div>
                    </section>
                </div>
            </article>
        </main>
    );
}
