/**
 * Complete Catalog of All 28 Indian States and 8 Union Territories (36 Total)
 * along with major cities for each state/UT.
 */

export const INDIAN_STATES_AND_CITIES = {
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Nellore", "Kurnool", "Rajahmundry", "Kakinada"],
    "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Tawang", "Pasighat", "Ziro"],
    "Assam": ["Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Nagaon", "Tinsukia", "Tezpur"],
    "Bihar": ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Purnia", "Darbhanga", "Begusarai"],
    "Chhattisgarh": ["Raipur", "Bhilai", "Durg", "Bilaspur", "Korba", "Rajnandgaon", "Jagdalpur"],
    "Goa": ["Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Gandhinagar", "Bhavnagar", "Jamnagar", "Vapi"],
    "Haryana": ["Gurugram", "Faridabad", "Panipat", "Ambala", "Karnal", "Hisar", "Rohtak", "Sonipat", "Panchkula"],
    "Himachal Pradesh": ["Shimla", "Dharamshala", "Solan", "Mandi", "Baddi", "Kullu", "Manali"],
    "Jharkhand": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar"],
    "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi", "Kalaburagi", "Davanagere", "Udupi"],
    "Kerala": ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur", "Kollam", "Kannur", "Alappuzha", "Kottayam"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Rewa", "Satna"],
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Navi Mumbai", "Chhatrapati Sambhajinagar", "Kolhapur", "Solapur"],
    "Manipur": ["Imphal", "Thoubal", "Churachandpur"],
    "Meghalaya": ["Shillong", "Tura", "Jowai"],
    "Mizoram": ["Aizawl", "Lunglei", "Champhai"],
    "Nagaland": ["Dimapur", "Kohima", "Mokokchung"],
    "Odisha": ["Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur", "Puri", "Balasore"],
    "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali", "Pathankot", "Hoshiarpur"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Bhilwara", "Alwar"],
    "Sikkim": ["Gangtok", "Namchi", "Gyalshing"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruppur", "Erode", "Vellore", "Thoothukudi"],
    "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam", "Secunderabad"],
    "Tripura": ["Agartala", "Udaipur", "Dharmanagar"],
    "Uttar Pradesh": ["Lucknow", "Noida", "Greater Noida", "Ghaziabad", "Kanpur", "Varanasi", "Agra", "Prayagraj", "Meerut", "Gorakhpur", "Bareilly"],
    "Uttarakhand": ["Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rishikesh", "Rudrapur", "Nainital"],
    "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Bardhaman", "Kharagpur", "Haldia", "Barasat", "Kalyani"],
    "Andaman and Nicobar Islands": ["Port Blair"],
    "Chandigarh": ["Chandigarh"],
    "Dadra and Nagar Haveli and Daman and Diu": ["Daman", "Silvassa", "Diu"],
    "Delhi": ["New Delhi", "Delhi", "Dwarka", "Rohini", "Saket", "Karol Bagh", "Connaught Place"],
    "Jammu and Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Udhampur"],
    "Ladakh": ["Leh", "Kargil"],
    "Lakshadweep": ["Kavaratti"],
    "Puducherry": ["Puducherry", "Karaikal"]
};

export const ALL_INDIAN_STATES = Object.keys(INDIAN_STATES_AND_CITIES).sort();

export const MAJOR_INDIAN_CITIES = [
    "Kolkata",
    "Mumbai",
    "New Delhi",
    "Bengaluru",
    "Pune",
    "Hyderabad",
    "Chennai",
    "Ahmedabad",
    "Gurugram",
    "Noida",
    "Jaipur",
    "Lucknow",
    "Surat",
    "Kochi",
    "Chandigarh",
    "Indore",
    "Bhopal",
    "Patna",
    "Bhubaneswar",
    "Guwahati",
    "Coimbatore",
    "Nagpur",
    "Visakhapatnam",
    "Vadodara",
    "Ludhiana",
    "Dehradun",
    "Ranchi",
    "Raipur"
];

export const ALL_INDIAN_CITIES = Array.from(
    new Set([
        ...MAJOR_INDIAN_CITIES,
        ...Object.values(INDIAN_STATES_AND_CITIES).flat()
    ])
).sort();

export function getCitiesForState(stateName) {
    if (!stateName) return ALL_INDIAN_CITIES;
    const matchKey = Object.keys(INDIAN_STATES_AND_CITIES).find(
        (k) => k.toLowerCase() === String(stateName).trim().toLowerCase()
    );
    return matchKey ? INDIAN_STATES_AND_CITIES[matchKey] : ALL_INDIAN_CITIES;
}

/**
 * Coordinates of Major Indian Cities for instant offline Haversine nearest-city fallback
 */
export const INDIAN_CITY_COORDINATES = [
    { city: "Kolkata", state: "West Bengal", lat: 22.5726, lng: 88.3639 },
    { city: "Howrah", state: "West Bengal", lat: 22.5958, lng: 88.2636 },
    { city: "Siliguri", state: "West Bengal", lat: 26.7271, lng: 88.3953 },
    { city: "Durgapur", state: "West Bengal", lat: 23.5204, lng: 87.3119 },
    { city: "Asansol", state: "West Bengal", lat: 23.6889, lng: 86.9661 },
    { city: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
    { city: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
    { city: "Nagpur", state: "Maharashtra", lat: 21.1458, lng: 79.0882 },
    { city: "Thane", state: "Maharashtra", lat: 19.2183, lng: 72.9781 },
    { city: "Nashik", state: "Maharashtra", lat: 19.9975, lng: 73.7898 },
    { city: "New Delhi", state: "Delhi", lat: 28.6139, lng: 77.209 },
    { city: "Gurugram", state: "Haryana", lat: 28.4595, lng: 77.0266 },
    { city: "Faridabad", state: "Haryana", lat: 28.4089, lng: 77.3178 },
    { city: "Noida", state: "Uttar Pradesh", lat: 28.5355, lng: 77.391 },
    { city: "Ghaziabad", state: "Uttar Pradesh", lat: 28.6692, lng: 77.4538 },
    { city: "Lucknow", state: "Uttar Pradesh", lat: 26.8467, lng: 80.9462 },
    { city: "Varanasi", state: "Uttar Pradesh", lat: 25.3176, lng: 82.9739 },
    { city: "Kanpur", state: "Uttar Pradesh", lat: 26.4499, lng: 80.3319 },
    { city: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
    { city: "Mysuru", state: "Karnataka", lat: 12.2958, lng: 76.6394 },
    { city: "Mangaluru", state: "Karnataka", lat: 12.9141, lng: 74.856 },
    { city: "Hyderabad", state: "Telangana", lat: 17.385, lng: 78.4867 },
    { city: "Warangal", state: "Telangana", lat: 17.9689, lng: 79.5941 },
    { city: "Chennai", state: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
    { city: "Coimbatore", state: "Tamil Nadu", lat: 11.0168, lng: 76.9558 },
    { city: "Madurai", state: "Tamil Nadu", lat: 9.9252, lng: 78.1198 },
    { city: "Ahmedabad", state: "Gujarat", lat: 23.0225, lng: 72.5714 },
    { city: "Surat", state: "Gujarat", lat: 21.1702, lng: 72.8311 },
    { city: "Vadodara", state: "Gujarat", lat: 22.3072, lng: 73.1812 },
    { city: "Rajkot", state: "Gujarat", lat: 22.3039, lng: 70.8022 },
    { city: "Jaipur", state: "Rajasthan", lat: 26.9124, lng: 75.7873 },
    { city: "Udaipur", state: "Rajasthan", lat: 24.5854, lng: 73.7125 },
    { city: "Jodhpur", state: "Rajasthan", lat: 26.2389, lng: 73.0243 },
    { city: "Kochi", state: "Kerala", lat: 9.9312, lng: 76.2673 },
    { city: "Thiruvananthapuram", state: "Kerala", lat: 8.5241, lng: 76.9366 },
    { city: "Kozhikode", state: "Kerala", lat: 11.2588, lng: 75.7804 },
    { city: "Chandigarh", state: "Chandigarh", lat: 30.7333, lng: 76.7794 },
    { city: "Ludhiana", state: "Punjab", lat: 30.901, lng: 75.8573 },
    { city: "Amritsar", state: "Punjab", lat: 31.634, lng: 74.8723 },
    { city: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
    { city: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
    { city: "Patna", state: "Bihar", lat: 25.5941, lng: 85.1376 },
    { city: "Bhubaneswar", state: "Odisha", lat: 20.2961, lng: 85.8245 },
    { city: "Guwahati", state: "Assam", lat: 26.1445, lng: 91.7362 },
    { city: "Visakhapatnam", state: "Andhra Pradesh", lat: 17.6868, lng: 83.2185 },
    { city: "Vijayawada", state: "Andhra Pradesh", lat: 16.5062, lng: 80.648 },
    { city: "Ranchi", state: "Jharkhand", lat: 23.3441, lng: 85.3096 },
    { city: "Jamshedpur", state: "Jharkhand", lat: 22.8046, lng: 86.2029 },
    { city: "Raipur", state: "Chhattisgarh", lat: 21.2514, lng: 81.6296 },
    { city: "Dehradun", state: "Uttarakhand", lat: 30.3165, lng: 78.0322 },
    { city: "Panaji", state: "Goa", lat: 15.4909, lng: 73.8278 }
];

export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestIndianCity(lat, lng) {
    let best = INDIAN_CITY_COORDINATES[0];
    let minKm = Infinity;
    for (const entry of INDIAN_CITY_COORDINATES) {
        const km = calculateHaversineKm(lat, lng, entry.lat, entry.lng);
        if (km < minKm) {
            minKm = km;
            best = entry;
        }
    }
    return {
        city: best.city,
        state: best.state,
        lat: best.lat,
        lng: best.lng,
        distanceKm: Math.round(minKm)
    };
}

/**
 * Resolves GPS (latitude, longitude) to { city, state, locality, latitude, longitude }
 * using OpenStreetMap Nominatim + BigDataCloud backup + instant Haversine fallback.
 */
export async function reverseGeocodeCoordinates(latitude, longitude) {
    const fallback = findNearestIndianCity(latitude, longitude);
    const normalizeCity = (rawCity) => {
        if (!rawCity) return "";
        if (/^calcutta$/i.test(rawCity)) return "Kolkata";
        if (/^bangalore$/i.test(rawCity)) return "Bengaluru";
        if (/^bombay$/i.test(rawCity)) return "Mumbai";
        if (/^gurgaon$/i.test(rawCity)) return "Gurugram";
        return rawCity;
    };

    // 1. Primary: OpenStreetMap Nominatim
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
                latitude
            )}&lon=${encodeURIComponent(longitude)}&zoom=12&addressdetails=1`,
            {
                headers: { "Accept-Language": "en" },
                signal: controller.signal
            }
        );
        clearTimeout(timer);
        if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const rawCity =
                addr.city ||
                addr.town ||
                addr.municipality ||
                addr.county ||
                addr.state_district ||
                "";
            const rawState = addr.state || "";
            const locality = addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || "";

            if (rawCity || rawState) {
                return {
                    city: normalizeCity(rawCity) || fallback.city,
                    state: rawState || fallback.state,
                    locality,
                    latitude,
                    longitude
                };
            }
        }
    } catch {}

    // 2. Backup: BigDataCloud client-side reverse geocode (free, no API key, works when Nominatim is blocked)
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
                latitude
            )}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`,
            { signal: controller.signal }
        );
        clearTimeout(timer);
        if (res.ok) {
            const d = await res.json();
            const rawCity = d?.city || d?.locality || "";
            const rawState = d?.principalSubdivision || "";
            const locality = d?.locality && d.locality !== d.city ? d.locality : "";
            if (rawCity || rawState) {
                return {
                    city: normalizeCity(rawCity) || fallback.city,
                    state: rawState || fallback.state,
                    locality,
                    latitude,
                    longitude
                };
            }
        }
    } catch {}

    // 3. Offline Haversine fallback
    return {
        city: fallback.city,
        state: fallback.state,
        locality: "",
        latitude,
        longitude
    };
}

/**
 * Resolves approximate City & State from IP address when GPS is unavailable or before GPS permission is granted.
 */
export async function detectApproximateLocationByIp() {
    const normalizeCityName = (rawCity) => {
        if (!rawCity) return "";
        if (/^calcutta$/i.test(rawCity)) return "Kolkata";
        if (/^bangalore$/i.test(rawCity)) return "Bengaluru";
        if (/^bombay$/i.test(rawCity)) return "Mumbai";
        if (/^gurgaon$/i.test(rawCity)) return "Gurugram";
        return rawCity;
    };

    const providers = [
        {
            url: "https://ipwho.is/",
            parse: (d) =>
                d && d.success !== false && (d.city || d.region)
                    ? { city: d.city, region: d.region, lat: Number(d.latitude), lng: Number(d.longitude) }
                    : null
        },
        {
            url: "https://ipapi.co/json/",
            parse: (d) =>
                d && (d.city || d.region)
                    ? { city: d.city, region: d.region, lat: Number(d.latitude), lng: Number(d.longitude) }
                    : null
        },
        {
            url: "https://freeipapi.com/api/json",
            parse: (d) =>
                d && (d.cityName || d.regionName)
                    ? { city: d.cityName, region: d.regionName, lat: Number(d.latitude), lng: Number(d.longitude) }
                    : null
        }
    ];

    for (const provider of providers) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3500);
            const res = await fetch(provider.url, { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const raw = await res.json();
                const parsed = provider.parse(raw);
                if (parsed) {
                    const nearest =
                        !isNaN(parsed.lat) && !isNaN(parsed.lng)
                            ? findNearestIndianCity(parsed.lat, parsed.lng)
                            : null;
                    return {
                        city: normalizeCityName(parsed.city) || nearest?.city || "Kolkata",
                        state: parsed.region || nearest?.state || "West Bengal",
                        locality: "",
                        latitude: !isNaN(parsed.lat) ? parsed.lat : nearest?.lat,
                        longitude: !isNaN(parsed.lng) ? parsed.lng : nearest?.lng,
                        source: "ip"
                    };
                }
            }
        } catch {}
    }

    return null;
}

export function findStateForCity(cityName) {
    if (!cityName) return "";
    const lower = String(cityName).trim().toLowerCase();
    for (const [state, cities] of Object.entries(INDIAN_STATES_AND_CITIES)) {
        if (cities.some((c) => c.toLowerCase() === lower)) {
            return state;
        }
    }
    const coordMatch = INDIAN_CITY_COORDINATES.find((c) => c.city.toLowerCase() === lower);
    return coordMatch ? coordMatch.state : "";
}
