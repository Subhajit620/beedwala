const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const registerMarketplace = require("./marketplace");

function createInMemoryMongoose() {
  const stores = {};
  const schemas = {};

  function matchesFilter(doc, filter = {}) {
    if (!filter || Object.keys(filter).length === 0) return true;
    for (const [key, val] of Object.entries(filter)) {
      if (key === "$or" && Array.isArray(val)) {
        if (!val.some((sub) => matchesFilter(doc, sub))) return false;
        continue;
      }
      if (key === "$and" && Array.isArray(val)) {
        if (!val.every((sub) => matchesFilter(doc, sub))) return false;
        continue;
      }
      const docVal = doc[key];
      if (val && typeof val === "object" && !(val instanceof RegExp) && !(val instanceof Date) && !mongoose.Types.ObjectId.isValid(val)) {
        if ("$in" in val) {
          const arr = Array.isArray(docVal) ? docVal : [docVal];
          if (!arr.some((x) => val.$in.map(String).includes(String(x)))) return false;
          continue;
        }
        if ("$all" in val) {
          if (!Array.isArray(docVal) || !val.$all.every((x) => docVal.includes(x))) return false;
          continue;
        }
        if ("$ne" in val) {
          if (String(docVal) === String(val.$ne)) return false;
          continue;
        }
        if ("$gte" in val && Number(docVal) < Number(val.$gte)) return false;
        if ("$lte" in val && Number(docVal) > Number(val.$lte)) return false;
        continue;
      }
      if (val instanceof RegExp) {
        if (!val.test(String(docVal || ""))) return false;
        continue;
      }
      if (String(docVal) !== String(val)) return false;
    }
    return true;
  }

  function makeQuery(items) {
    let list = [...items];
    const q = {
      sort(spec) {
        const [[field, dir]] = Object.entries(spec || { createdAt: -1 });
        list.sort((a, b) => (a[field] > b[field] ? dir : a[field] < b[field] ? -dir : 0));
        return q;
      },
      skip(n) {
        list = list.slice(n);
        return q;
      },
      limit(n) {
        list = list.slice(0, n);
        return q;
      },
      select() {
        return q;
      },
      lean: async () => list.map((d) => ({ ...d })),
      then(resolve, reject) {
        return Promise.resolve(list).then(resolve, reject);
      },
    };
    return q;
  }

  function buildModel(name, schema) {
    schemas[name] = schema;
    stores[name] = stores[name] || [];
    const store = stores[name];

    const wrapDoc = (raw) => {
      const doc = {
        ...raw,
        _id: raw._id || new mongoose.Types.ObjectId(),
        createdAt: raw.createdAt || new Date(),
        updatedAt: raw.updatedAt || new Date(),
        toObject() {
          const copy = { ...this };
          delete copy.save;
          delete copy.toObject;
          return copy;
        },
        async save() {
          this.updatedAt = new Date();
          const idx = store.findIndex((x) => String(x._id) === String(this._id));
          if (idx >= 0) store[idx] = this;
          else store.push(this);
          return this;
        },
      };
      return doc;
    };

    return {
      async countDocuments(filter = {}) {
        return store.filter((d) => matchesFilter(d, filter)).length;
      },
      find(filter = {}) {
        return makeQuery(store.filter((d) => matchesFilter(d, filter)));
      },
      async findOne(filter = {}) {
        return store.find((d) => matchesFilter(d, filter)) || null;
      },
      async exists(filter = {}) {
        const found = store.find((d) => matchesFilter(d, filter));
        return found ? { _id: found._id } : null;
      },
      async findById(id) {
        return store.find((d) => String(d._id) === String(id)) || null;
      },
      async create(data) {
        const doc = wrapDoc({
          status: name === "MarketplaceUser" ? "active" : data.status || "Published",
          ...data,
        });
        store.push(doc);
        return doc;
      },
      async insertMany(arr) {
        const created = arr.map((item) => wrapDoc(item));
        store.push(...created);
        return created;
      },
      async updateMany(filter, update) {
        let count = 0;
        for (const doc of store) {
          if (matchesFilter(doc, filter)) {
            if (update.$set) Object.assign(doc, update.$set);
            count++;
          }
        }
        return { modifiedCount: count };
      },
      async findByIdAndUpdate(id, update, opts = {}) {
        const doc = store.find((d) => String(d._id) === String(id));
        if (!doc) return null;
        if (update.$set) Object.assign(doc, update.$set);
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) {
            doc[k] = (Number(doc[k]) || 0) + Number(v);
          }
        }
        return opts.new ? doc : doc;
      },
      async findByIdAndDelete(id) {
        const idx = store.findIndex((d) => String(d._id) === String(id));
        if (idx === -1) return null;
        const [removed] = store.splice(idx, 1);
        return removed;
      },
      async deleteOne(filter) {
        const idx = store.findIndex((d) => matchesFilter(d, filter));
        if (idx >= 0) store.splice(idx, 1);
        return { deletedCount: idx >= 0 ? 1 : 0 };
      },
      async distinct(field, filter = {}) {
        const vals = new Set();
        store.filter((d) => matchesFilter(d, filter)).forEach((d) => {
          if (d[field]) vals.add(d[field]);
        });
        return [...vals];
      },
    };
  }

  const fakeMongoose = {
    Schema: mongoose.Schema,
    Types: mongoose.Types,
    connection: { readyState: 1 },
    models: {},
    model(name, schema) {
      if (!this.models[name]) {
        this.models[name] = buildModel(name, schema);
      }
      return this.models[name];
    },
    stores,
    schemas,
  };

  return fakeMongoose;
}

function setupMarketplaceTestHarness() {
  const routes = {};
  const audits = [];
  const fakeMongoose = createInMemoryMongoose();

  const adminGuard = (req, res, next) => {
    if (req.headers?.["x-admin-test"] === "true") return next();
    return res.status(401).json({ success: false, message: "Admin auth required" });
  };

  const recordAudit = async (action, category, targetId, targetLabel, details) => {
    audits.push({ action, category, targetId, targetLabel, details });
  };

  const methods = ["get", "post", "put", "patch", "delete"];
  const app = Object.fromEntries(
    methods.map((m) => [
      m,
      (path, ...handlers) => {
        routes[`${m.toUpperCase()} ${path}`] = handlers;
      },
    ])
  );

  registerMarketplace(app, fakeMongoose, adminGuard, recordAudit);

  async function invoke(routeKey, reqOverrides = {}) {
    const handlers = routes[routeKey];
    assert.ok(handlers, `Route not registered: ${routeKey}`);

    const req = {
      body: {},
      query: {},
      params: {},
      headers: {},
      ip: "127.0.0.1",
      ...reqOverrides,
    };

    const res = {
      statusCode: 200,
      headers: {},
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      setHeader(k, v) {
        this.headers[k] = v;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
      send(payload) {
        this.body = payload;
        return this;
      },
    };

    let idx = 0;
    const pending = [];
    function next() {
      const fn = handlers[idx++];
      if (fn) {
        const p = Promise.resolve(fn(req, res, next));
        pending.push(p);
        return p;
      }
      return Promise.resolve();
    }
    await next();
    await Promise.all(pending);
    return res;
  }

  return { routes, invoke, audits, fakeMongoose, adminGuard };
}

test("1. All admin marketplace routes enforce the admin authorization guard", async () => {
  const { routes, adminGuard, invoke } = setupMarketplaceTestHarness();
  const adminRoutes = Object.keys(routes).filter((r) => r.includes("/api/admin/marketplace"));
  assert.ok(adminRoutes.length >= 5, "Should register at least 5 admin marketplace routes");

  for (const r of adminRoutes) {
    assert.equal(routes[r][0], adminGuard, `${r} must have adminGuard as first middleware`);
    const unauthorizedRes = await invoke(r, { params: { id: "123" } });
    assert.equal(unauthorizedRes.statusCode, 401);
  }
});

test("2. User Registration, Login, OTP Verification, and Role Switching work end-to-end", async () => {
  const { invoke } = setupMarketplaceTestHarness();

  // Register new Owner account
  const regRes = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Rohan Chatterjee",
      phone: "9876543210",
      email: "rohan@example.com",
      password: "password123",
      role: "Owner",
      city: "Kolkata",
    },
  });

  assert.equal(regRes.statusCode, 201);
  assert.equal(regRes.body.success, true);
  assert.ok(regRes.body.token.startsWith("bw_mkt_"));
  assert.equal(regRes.body.user.role, "Owner");
  assert.ok(regRes.body.otpPreview, "Should return 6-digit OTP preview in sandbox mode");

  const token = regRes.body.token;
  const otp = regRes.body.otpPreview;

  // Verify mobile OTP
  const verifyRes = await invoke("POST /api/marketplace/auth/verify-otp", {
    body: { identifier: "9876543210", otp },
  });
  assert.equal(verifyRes.statusCode, 200);
  assert.equal(verifyRes.body.user.isPhoneVerified, true);

  // Login with email & password
  const loginRes = await invoke("POST /api/marketplace/auth/login", {
    body: { identifier: "rohan@example.com", password: "password123" },
  });
  assert.equal(loginRes.statusCode, 200);
  assert.equal(loginRes.body.success, true);

  // Switch role seamlessly between Owner and Buyer
  const profileRes = await invoke("PUT /api/marketplace/auth/profile", {
    headers: { authorization: `Bearer ${token}` },
    body: { role: "Buyer", city: "Mumbai" },
  });
  assert.equal(profileRes.statusCode, 200);
  assert.equal(profileRes.body.user.role, "Buyer");
  assert.equal(profileRes.body.user.city, "Mumbai");
});

test("3. Post Property, Search/Filtering, Fraud Detection, Enquiry/Visit & OLX Chat work end-to-end", async () => {
  const { invoke, audits } = setupMarketplaceTestHarness();

  // Register Owner and Buyer
  const ownerReg = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Owner Vikram",
      phone: "9111122222",
      email: "vikram@example.com",
      password: "password123",
      role: "Owner",
      city: "Kolkata",
    },
  });
  const ownerToken = ownerReg.body.token;

  const buyerReg = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Tenant Priya",
      phone: "9333344444",
      email: "priya@example.com",
      password: "password123",
      role: "Tenant",
      city: "Kolkata",
    },
  });
  const buyerToken = buyerReg.body.token;

  // Owner posts a Rent listing
  const postRes = await invoke("POST /api/marketplace/listings", {
    headers: { authorization: `Bearer ${ownerToken}` },
    body: {
      listingType: "Rent",
      category: "Residential",
      subType: "Flat / Apartment",
      title: "Spacious 3 BHK Apartment in Salt Lake Sector V",
      description: "Well ventilated 3 BHK apartment near metro station with covered car parking and 24x7 security.",
      address: "Plot 14, Block EP",
      locality: "Salt Lake",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700091",
      bhk: 3,
      bathrooms: 2,
      builtUpArea: 1450,
      furnishing: "Semi-Furnished",
      monthlyRent: 32000,
      securityDeposit: 64000,
      amenities: ["Lift", "Power Backup", "Covered Parking"],
      photos: ["/properties/residential-flat.jpg"],
      status: "Published",
    },
  });

  assert.equal(postRes.statusCode, 201);
  assert.equal(postRes.body.success, true);
  assert.equal(postRes.body.data.status, "Pending Review");
  const listingId = postRes.body.data._id;

  // Admin moderates listing: approves ("Published") + marks Verified & Featured + records audit log
  const modRes = await invoke("PATCH /api/admin/marketplace/listings/:id/moderate", {
    headers: { "x-admin-test": "true" },
    params: { id: String(listingId) },
    body: { status: "Published", isVerified: true, isFeatured: true },
  });
  assert.equal(modRes.statusCode, 200);
  assert.equal(modRes.body.data.status, "Published");
  assert.equal(modRes.body.data.isFeatured, true);
  assert.ok(audits.length > 0, "Admin moderation action should be recorded in audit log");

  // Public search by listingType=Rent & city=Kolkata now returns the approved listing
  const searchRes = await invoke("GET /api/marketplace/listings", {
    query: { listingType: "Rent", city: "Kolkata", bhk: "3" },
  });
  assert.equal(searchRes.statusCode, 200);
  assert.ok(searchRes.body.data.some((l) => String(l._id) === String(listingId)));

  // Buyer submits Enquiry + Schedules Visit
  const enqRes = await invoke("POST /api/marketplace/enquiries", {
    headers: { authorization: `Bearer ${buyerToken}` },
    body: {
      listingId: String(listingId),
      name: "Tenant Priya",
      phone: "9333344444",
      email: "priya@example.com",
      message: "I would like to visit this Saturday at 11 AM.",
      preferredVisitDate: "2026-11-15",
      preferredVisitTime: "11:00 AM",
    },
  });
  assert.equal(enqRes.statusCode, 201);
  assert.equal(enqRes.body.data.status, "Visit Scheduled");

  // Buyer cannot modify or delete Owner's listing (403)
  const forbiddenListingDelete = await invoke("DELETE /api/marketplace/listings/:id", {
    headers: { authorization: `Bearer ${buyerToken}` },
    params: { id: String(listingId) },
  });
  assert.equal(forbiddenListingDelete.statusCode, 403);

  // Owner updates enquiry & confirms visit
  const ownerEnqUpdate = await invoke("PATCH /api/marketplace/enquiries/:id", {
    headers: { authorization: `Bearer ${ownerToken}` },
    params: { id: String(enqRes.body.data._id) },
    body: {
      status: "Visit Scheduled",
      visitStatus: "Confirmed",
      ownerReply: "Confirmed for Saturday 11 AM. Welcome!",
    },
  });
  assert.equal(ownerEnqUpdate.statusCode, 200);
  assert.equal(ownerEnqUpdate.body.data.visitStatus, "Confirmed");

  // Buyer starts OLX-style chat conversation with Owner + sends Offer
  const convRes = await invoke("POST /api/marketplace/conversations/start", {
    headers: { authorization: `Bearer ${buyerToken}` },
    body: {
      listingId: String(listingId),
      initialMessage: "Hi Vikram, can we close at ₹30,000/month?",
      offerAmount: 30000,
    },
  });
  assert.equal(convRes.statusCode, 200);
  const convId = String(convRes.body.data._id);

  // Owner replies in chat
  const msgRes = await invoke("POST /api/marketplace/conversations/:id/messages", {
    headers: { authorization: `Bearer ${ownerToken}` },
    params: { id: convId },
    body: { text: "Let's meet during your scheduled visit and finalize!" },
  });
  assert.equal(msgRes.statusCode, 201);
  assert.equal(msgRes.body.data.status, "delivered");
});

test("4. Mandatory Rental Authentication, Public Browsing, Rental Applications & Access Control (All 9 Rental Scenarios)", async () => {
  const { invoke } = setupMarketplaceTestHarness();

  // Register Owner, Tenant, and a 3rd Outsider User
  const ownerReg = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Landlord Anirban",
      phone: "9800011111",
      email: "anirban@example.com",
      password: "password123",
      role: "Owner",
      city: "Kolkata",
    },
  });
  const ownerToken = ownerReg.body.token;

  const tenantReg = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Tenant Sneha",
      phone: "9800022222",
      email: "sneha@example.com",
      password: "password123",
      role: "Tenant",
      city: "Kolkata",
    },
  });
  const tenantToken = tenantReg.body.token;

  const outsiderReg = await invoke("POST /api/marketplace/auth/register", {
    body: {
      name: "Outsider Rahul",
      phone: "9800033333",
      email: "rahul@example.com",
      password: "password123",
      role: "Tenant",
      city: "Mumbai",
    },
  });
  const outsiderToken = outsiderReg.body.token;

  // Scenario 6 & 9: Logged-in owner can post a rental listing, and unapproved listing is hidden from public search
  const postRentalRes = await invoke("POST /api/rentals", {
    headers: { authorization: `Bearer ${ownerToken}` },
    body: {
      category: "Residential",
      subType: "Flat / Apartment",
      title: "Sunny 2 BHK Rental Flat in Ballygunge",
      description: "Modular kitchen, airy balcony, 5 mins from metro.",
      address: "18 Dover Lane",
      locality: "Ballygunge",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700019",
      bhk: 2,
      bathrooms: 2,
      builtUpArea: 1120,
      furnishing: "Furnished",
      monthlyRent: 28000,
      securityDeposit: 56000,
    },
  });
  assert.equal(postRentalRes.statusCode, 201);
  assert.equal(postRentalRes.body.data.status, "Pending Review");
  const pendingListingId = String(postRentalRes.body.data._id);

  // Scenario 9: Unapproved listing is hidden from public search & public detail
  const publicSearchBeforeApproval = await invoke("GET /api/rentals/search", {
    query: { q: "Sunny 2 BHK Rental Flat in Ballygunge" },
  });
  assert.equal(publicSearchBeforeApproval.statusCode, 200);
  assert.equal(
    publicSearchBeforeApproval.body.data.some((l) => String(l._id) === pendingListingId),
    false,
    "Pending Review rental must not appear in public search"
  );

  const guestViewPendingRes = await invoke("GET /api/rentals/:id", {
    params: { id: pendingListingId },
  });
  assert.equal(guestViewPendingRes.statusCode, 403, "Guest cannot open Pending Review rental detail");

  // Admin approves the rental listing
  await invoke("PATCH /api/admin/marketplace/listings/:id/moderate", {
    headers: { "x-admin-test": "true" },
    params: { id: pendingListingId },
    body: { status: "Published", isVerified: true },
  });

  // Scenario 1: Guest can search rentals without login
  const guestSearchRes = await invoke("GET /api/rentals/search", {
    query: { city: "Kolkata", bhk: "2" },
  });
  assert.equal(guestSearchRes.statusCode, 200);
  assert.ok(
    guestSearchRes.body.data.some((l) => String(l._id) === pendingListingId),
    "Approved rental appears in public search for guest"
  );

  // Scenario 2: Guest can view rental details without login, with private owner contact masked
  const guestDetailRes = await invoke("GET /api/rentals/:id", {
    params: { id: pendingListingId },
  });
  assert.equal(guestDetailRes.statusCode, 200);
  assert.equal(guestDetailRes.body.data.title, "Sunny 2 BHK Rental Flat in Ballygunge");
  assert.equal(guestDetailRes.body.data.ownerPhone, undefined, "Raw ownerPhone must be removed for unauthenticated guest");
  assert.ok(guestDetailRes.body.data.ownerPhoneMasked.includes("••••"), "Owner phone must be masked for unauthenticated guest");

  // Scenario 3: Guest clicking Apply for Rent receives 401
  const guestApplyRes = await invoke("POST /api/rentals/:id/apply", {
    params: { id: pendingListingId },
    body: { applicantName: "Guest User", phone: "9000000000" },
  });
  assert.equal(guestApplyRes.statusCode, 401);

  // Scenario 4: Guest clicking Chat or Contact receives 401
  const guestChatRes = await invoke("POST /api/marketplace/conversations/start", {
    body: { listingId: pendingListingId, initialMessage: "Hello" },
  });
  assert.equal(guestChatRes.statusCode, 401);

  const guestContactRes = await invoke("POST /api/rentals/:id/contact", {
    params: { id: pendingListingId },
    body: { name: "Guest", phone: "9000000000", message: "Interested" },
  });
  assert.equal(guestContactRes.statusCode, 401);

  const guestEnquiryRes = await invoke("POST /api/marketplace/enquiries", {
    body: { listingId: pendingListingId, name: "Guest", phone: "9000000000", message: "Interested" },
  });
  assert.equal(guestEnquiryRes.statusCode, 401);

  // Scenario 5: Logged-in tenant can apply for rent
  const tenantApplyRes = await invoke("POST /api/rentals/:id/apply", {
    headers: { authorization: `Bearer ${tenantToken}` },
    params: { id: pendingListingId },
    body: {
      applicantName: "Tenant Sneha",
      phone: "9800022222",
      email: "sneha@example.com",
      preferredMoveInDate: "2026-12-01",
      occupantsCount: 2,
      employmentStatus: "Salaried Professional",
      message: "Working at Sector V IT park, looking for long-term 11-month lease.",
      preferredVisitDate: "2026-11-20",
    },
  });
  assert.equal(tenantApplyRes.statusCode, 201);
  assert.equal(tenantApplyRes.body.data.status, "Submitted");
  const applicationId = String(tenantApplyRes.body.data._id);

  // Scenario 7: Tenant cannot edit another owner's property (403)
  const tenantEditRes = await invoke("PUT /api/rentals/:id", {
    headers: { authorization: `Bearer ${tenantToken}` },
    params: { id: pendingListingId },
    body: { monthlyRent: 5000, title: "Hacked Title" },
  });
  assert.equal(tenantEditRes.statusCode, 403);

  // Scenario 8: User cannot access another user's private chat or another owner's rental applications (403)
  const chatStartRes = await invoke("POST /api/marketplace/conversations/start", {
    headers: { authorization: `Bearer ${tenantToken}` },
    body: { listingId: pendingListingId, initialMessage: "Hi Anirban, I submitted my rental application!" },
  });
  assert.equal(chatStartRes.statusCode, 200);
  const privateConvId = String(chatStartRes.body.data._id);

  const outsiderChatReadRes = await invoke("GET /api/marketplace/conversations/:id/messages", {
    headers: { authorization: `Bearer ${outsiderToken}` },
    params: { id: privateConvId },
  });
  assert.equal(outsiderChatReadRes.statusCode, 403, "Outsider must receive 403 when reading private chat");

  const outsiderAppReadRes = await invoke("GET /api/rentals/applications/:id", {
    headers: { authorization: `Bearer ${outsiderToken}` },
    params: { id: applicationId },
  });
  assert.equal(outsiderAppReadRes.statusCode, 403, "Outsider must receive 403 when reading someone else's rental application");

  const outsiderAppPatchRes = await invoke("PATCH /api/rentals/applications/:id", {
    headers: { authorization: `Bearer ${outsiderToken}` },
    params: { id: applicationId },
    body: { status: "Accepted" },
  });
  assert.equal(outsiderAppPatchRes.statusCode, 403, "Outsider must receive 403 when updating someone else's rental application");

  // Owner can shortlist and accept the rental application for their own property
  const ownerShortlistRes = await invoke("PATCH /api/rentals/applications/:id", {
    headers: { authorization: `Bearer ${ownerToken}` },
    params: { id: applicationId },
    body: { status: "Shortlisted", ownerNotes: "Profile looks great, see you on the 20th!" },
  });
  assert.equal(ownerShortlistRes.statusCode, 200);
  assert.equal(ownerShortlistRes.body.data.status, "Shortlisted");
});
