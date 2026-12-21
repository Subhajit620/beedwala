const path = require("path");
try {
    require("dotenv").config({ path: path.join(__dirname, ".env") });
    require("dotenv").config({ path: path.join(__dirname, "../baanknet-froentend/baanknet-server/.env") });
} catch {
    try {
        require("../baanknet-froentend/baanknet-server/node_modules/dotenv").config({
            path: path.join(__dirname, "../baanknet-froentend/baanknet-server/.env")
        });
    } catch {}
}

const MONGODB_URI = process.env.MONGODB_URI || "";
const BAANKNET_API_URL = process.env.BAANKNET_API_URL || "https://baanknet.com/api/v1/property/detail/property-filter";
const PAGE_SIZE = parseInt(process.env.PAGE_SIZE, 10) || 100;
const REQUEST_DELAY_MS = parseInt(process.env.REQUEST_DELAY_MS, 10) || 400;
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES, 10) || 3;
const SYNC_INTERVAL_MINUTES = parseInt(process.env.SYNC_INTERVAL_MINUTES, 10) || 30;

// Complete Catalog of All 36 Indian States & Union Territories for Baanknet API
const ALL_STATES = [
    { stateId: 1, stateName: "Andaman and Nicobar Islands" },
    { stateId: 2, stateName: "Andhra Pradesh" },
    { stateId: 3, stateName: "Arunachal Pradesh" },
    { stateId: 4, stateName: "Assam" },
    { stateId: 5, stateName: "Bihar" },
    { stateId: 6, stateName: "Chandigarh" },
    { stateId: 7, stateName: "Chhattisgarh" },
    { stateId: 8, stateName: "Dadra and Nagar Haveli and Daman and Diu" },
    { stateId: 10, stateName: "Delhi" },
    { stateId: 11, stateName: "Goa" },
    { stateId: 12, stateName: "Gujarat" },
    { stateId: 13, stateName: "Haryana" },
    { stateId: 14, stateName: "Himachal Pradesh" },
    { stateId: 15, stateName: "Jammu and Kashmir" },
    { stateId: 16, stateName: "Jharkhand" },
    { stateId: 17, stateName: "Karnataka" },
    { stateId: 18, stateName: "Kerala" },
    { stateId: 19, stateName: "Lakshadweep" },
    { stateId: 20, stateName: "Madhya Pradesh" },
    { stateId: 21, stateName: "Maharashtra" },
    { stateId: 22, stateName: "Manipur" },
    { stateId: 23, stateName: "Meghalaya" },
    { stateId: 24, stateName: "Mizoram" },
    { stateId: 25, stateName: "Nagaland" },
    { stateId: 26, stateName: "Odisha" },
    { stateId: 27, stateName: "Puducherry" },
    { stateId: 28, stateName: "Punjab" },
    { stateId: 29, stateName: "Rajasthan" },
    { stateId: 30, stateName: "Sikkim" },
    { stateId: 31, stateName: "Tamil Nadu" },
    { stateId: 32, stateName: "Telangana" },
    { stateId: 33, stateName: "Tripura" },
    { stateId: 34, stateName: "Uttar Pradesh" },
    { stateId: 35, stateName: "Uttarakhand" },
    { stateId: 36, stateName: "West Bengal" },
    { stateId: 37, stateName: "Ladakh" }
];

// Set stateId/cityId via env only if restricting to a single region; default is ALL states & ALL cities across India
const DEFAULT_STATE_ID = process.env.STATE_ID ? parseInt(process.env.STATE_ID, 10) : null;
const DEFAULT_CITY_ID = process.env.CITY_ID ? parseInt(process.env.CITY_ID, 10) : null;

const defaultSearch = {
    ...(DEFAULT_STATE_ID ? { stateId: DEFAULT_STATE_ID } : {}),
    ...(DEFAULT_CITY_ID ? { cityId: DEFAULT_CITY_ID } : {}),
    propTypeOfActionId: []
};

module.exports = {
    MONGODB_URI,
    BAANKNET_API_URL,
    PAGE_SIZE,
    REQUEST_DELAY_MS,
    MAX_RETRIES,
    SYNC_INTERVAL_MINUTES,
    ALL_STATES,
    allStates: ALL_STATES,
    mongodbUri: MONGODB_URI,
    apiUrl: BAANKNET_API_URL,
    pageSize: PAGE_SIZE,
    requestDelayMs: REQUEST_DELAY_MS,
    maxRetries: MAX_RETRIES,
    syncIntervalMinutes: SYNC_INTERVAL_MINUTES,
    defaultSearch
};
