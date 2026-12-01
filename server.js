
// LearnHub backend: Express API connected to MongoDB Atlas.
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");
const { randomBytes, createHash, timingSafeEqual } = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_SPACES = 5;
const client = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
});

app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});
app.use("/images", express.static(path.join(__dirname, "public", "images")));
app.use("/images", (req, res) => res.status(404).json({ message: "Image not found" }));

// Reusable helpers keep the routes short.
function httpError(status, message) {
    return Object.assign(new Error(message), { status });
}

function sendError(res, error, fallback) {
    console.error(fallback, error.message);
    return res.status(error.status || 500).json({
        message: error.status ? error.message : fallback
    });
}

function countQuantities(lessonIds) {
    const counts = new Map();
    for (const id of lessonIds) counts.set(id, (counts.get(id) || 0) + 1);
    return counts;
}

function tokenHash(token) {
    return createHash("sha256").update(token).digest("hex");
}

function validToken(token, storedHash) {
    if (typeof token !== "string" || typeof storedHash !== "string" ||
        !/^[a-f0-9]{64}$/i.test(storedHash)) return false;
    return timingSafeEqual(
        Buffer.from(tokenHash(token), "hex"),
        Buffer.from(storedHash, "hex")
    );
}

function requireAdmin(req, res, next) {
    if (!process.env.ADMIN_API_KEY || req.get("x-admin-key") !== process.env.ADMIN_API_KEY) {
        return res.status(401).json({ message: "Unauthorized: Admin access required" });
    }
    next();
}

// Validate lessons and calculate the price using MongoDB data.
async function getBookingDetails(lessonIds, session) {
    const quantities = countQuantities(lessonIds);
    const ids = [...quantities.keys()];
    const lessons = await app.locals.db.collection("lessons")
        .find({ id: { $in: ids } }, session ? { session } : {})
        .toArray();

    if (lessons.length !== ids.length) {
        throw httpError(400, "One or more lessons do not exist");
    }
    for (const lesson of lessons) {
        if (lesson.spaces < quantities.get(lesson.id)) {
            throw httpError(409, `Not enough spaces for lesson ${lesson.id}`);
        }
    }

    const prices = new Map(lessons.map(lesson => [lesson.id, lesson.price]));
    const total = lessonIds.reduce((sum, id) => sum + prices.get(id), 0);
    return { quantities, total };
}

// This runs inside a MongoDB transaction to avoid partial bookings.
async function reduceSpaces(quantities, session) {
    const lessons = app.locals.db.collection("lessons");
    for (const [id, quantity] of quantities) {
        const result = await lessons.updateOne(
            { id, spaces: { $gte: quantity } },
            { $inc: { spaces: -quantity } },
            { session }
        );
        if (result.matchedCount !== 1) {
            throw httpError(409, `Not enough spaces for lesson ${id}`);
        }
    }
}

// GET: API status and lessons, with optional backend search.
app.get("/", (req, res) => {
    res.json({ message: "CST3144 Backend API is running" });
});

app.get("/lessons", async (req, res) => {
    try {
        const search = typeof req.query.search === "string"
            ? req.query.search.trim().toLowerCase() : "";
        const lessons = await app.locals.db.collection("lessons")
            .find({}).project({ _id: 0 }).sort({ id: 1 }).toArray();

        if (!search) return res.json(lessons);
        const results = lessons.filter(lesson =>
            [lesson.subject, lesson.location, lesson.teacher, lesson.price, lesson.spaces]
                .some(value => String(value ?? "").toLowerCase().includes(search))
        );
        res.json(results);
    } catch (error) {
        sendError(res, error, "Failed to retrieve lessons");
    }
});

// POST: two-step bookings for the new frontend, or legacy checkout.
app.post("/orders", async (req, res) => {
    const { name, phone, lessonIds, bookingFlow } = req.body || {};
    const validName = typeof name === "string" &&
        /^[A-Za-z]+(?: [A-Za-z]+)*$/.test(name.trim());
    const validPhone = typeof phone === "string" && /^[0-9]+$/.test(phone.trim());
    const validLessons = Array.isArray(lessonIds) && lessonIds.length > 0 &&
        lessonIds.every(id => Number.isSafeInteger(id) && id > 0);

    if (!validName || !validPhone || !validLessons) {
        return res.status(400).json({ message: "Invalid booking information" });
    }

    const orders = app.locals.db.collection("orders");
    const details = { name: name.trim(), phone: phone.trim(), lessonIds: [...lessonIds] };

    if (bookingFlow === "two-step") {
        try {
            const { total } = await getBookingDetails(lessonIds);
            const confirmationToken = randomBytes(32).toString("hex");
            const order = {
                ...details, total, status: "pending",
                confirmationTokenHash: tokenHash(confirmationToken),
                expiresAt: new Date(Date.now() + 15 * 60 * 1000),
                createdAt: new Date()
            };
            const result = await orders.insertOne(order);
            return res.status(201).json({
                message: "Booking prepared. Confirmation required.",
                orderId: result.insertedId, total, status: "pending", confirmationToken
            });
        } catch (error) {
            return sendError(res, error, "Unable to prepare booking");
        }
    }

    // Existing deployed frontend: one POST both books and reduces spaces.
    const session = client.startSession();
    try {
        const booking = await session.withTransaction(async () => {
            const { quantities, total } = await getBookingDetails(lessonIds, session);
            await reduceSpaces(quantities, session);
            const result = await orders.insertOne(
                { ...details, total, createdAt: new Date() }, { session }
            );
            return { orderId: result.insertedId, total };
        });
        return res.status(201).json({ message: "Order saved successfully", ...booking });
    } catch (error) {
        return sendError(res, error, "Failed to save booking");
    } finally {
        await session.endSession();
    }
});

// GET: count confirmed enrolments, including older orders without a status.
app.get("/enrolment/:lessonid", async (req, res) => {
    const lessonId = Number(req.params.lessonid);
    if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
        return res.status(400).json({ message: "Invalid lesson ID" });
    }
    try {
        const db = app.locals.db;
        const lesson = await db.collection("lessons").findOne({ id: lessonId });
        if (!lesson) return res.status(404).json({ message: "Lesson not found" });

        const results = await db.collection("orders").aggregate([
            { $match: { $or: [
                { status: "confirmed" }, { status: { $exists: false } }
            ] } },
            { $unwind: "$lessonIds" },
            { $match: { lessonIds: lessonId } },
            { $count: "totalEnrolments" }
        ]).toArray();

        res.json({ lessonId, totalEnrolments: results[0]?.totalEnrolments || 0 });
    } catch (error) {
        sendError(res, error, "Failed to retrieve enrolments");
    }
});

// PUT: confirm a pending booking. The first lesson ID goes in the URL.
app.put("/lessons/:id", async (req, res, next) => {
    if (req.body?.action !== "confirm-booking") return next();

    const lessonId = Number(req.params.id);
    const { bookingId, confirmationToken } = req.body;
    if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
        return res.status(400).json({ message: "Invalid lesson ID" });
    }
    if (typeof bookingId !== "string" || !/^[a-f0-9]{24}$/i.test(bookingId) ||
        typeof confirmationToken !== "string" || !/^[a-f0-9]{64}$/i.test(confirmationToken)) {
        return res.status(400).json({ message: "Invalid booking confirmation data" });
    }

    const session = client.startSession();
    const orders = app.locals.db.collection("orders");
    const orderId = new ObjectId(bookingId);

    try {
        const booking = await session.withTransaction(async () => {
            const order = await orders.findOne({ _id: orderId }, { session });
            if (!order) throw httpError(404, "Booking not found");
            if (!validToken(confirmationToken, order.confirmationTokenHash)) {
                throw httpError(401, "Invalid booking confirmation token");
            }
            if (!Array.isArray(order.lessonIds) || order.lessonIds[0] !== lessonId) {
                throw httpError(400, "Booking does not match lesson ID");
            }
            if (order.status === "confirmed") {
                return { orderId: order._id, total: order.total, alreadyConfirmed: true };
            }
            if (order.status !== "pending") throw httpError(409, "Booking cannot be confirmed");
            if (!(order.expiresAt instanceof Date) || order.expiresAt <= new Date()) {
                throw httpError(410, "Booking confirmation has expired");
            }

            const claimed = await orders.updateOne(
                { _id: orderId, status: "pending", confirmationTokenHash: order.confirmationTokenHash,
                  expiresAt: { $gt: new Date() } },
                { $set: { status: "confirmed", confirmedAt: new Date() } },
                { session }
            );
            if (claimed.matchedCount !== 1) throw httpError(409, "Booking could not be confirmed");
            await reduceSpaces(countQuantities(order.lessonIds), session);
            return { orderId: order._id, total: order.total, alreadyConfirmed: false };
        });

        res.json({
            message: booking.alreadyConfirmed ? "Booking already confirmed" : "Booking confirmed successfully",
            orderId: booking.orderId, total: booking.total, status: "confirmed"
        });
    } catch (error) {
        sendError(res, error, "Failed to confirm booking");
    } finally {
        await session.endSession();
    }
});

// PUT: protected administrator updates for lesson fields or spaces.
app.put("/lessons/:id", requireAdmin, async (req, res) => {
    const lessonId = Number(req.params.id);
    const body = req.body;
    if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
        return res.status(400).json({ message: "Invalid lesson ID" });
    }
    if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
        return res.status(400).json({ message: "Invalid lesson update data" });
    }

    try {
        const filter = { id: lessonId };
        let update;
        let message = "Lesson updated successfully";

        if (Object.hasOwn(body, "change")) {
            if (Object.keys(body).length !== 1 || ![-1, 1].includes(body.change)) {
                throw httpError(400, "Invalid space change");
            }
            filter.spaces = body.change === -1 ? { $gt: 0 } : { $lt: MAX_SPACES };
            update = { $inc: { spaces: body.change } };
            message = "Available spaces updated successfully";
        } else {
            const allowed = ["subject", "teacher", "location", "price", "spaces", "icon"];
            const labels = { subject: "subject", teacher: "teacher name",
                location: "location", icon: "lesson icon" };
            const values = {};

            for (const [field, value] of Object.entries(body)) {
                if (!allowed.includes(field)) {
                    throw httpError(400, `Field "${field}" cannot be updated`);
                }
                if (field in labels) {
                    if (typeof value !== "string" || !value.trim() || value.trim().length > 100) {
                        throw httpError(400, `Invalid ${labels[field]}`);
                    }
                    values[field] = value.trim();
                } else if (field === "price") {
                    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
                        throw httpError(400, "Invalid lesson price");
                    }
                    values.price = value;
                } else if (field === "spaces") {
                    if (!Number.isInteger(value) || value < 0 || value > MAX_SPACES) {
                        throw httpError(400, `Spaces must be an integer between 0 and ${MAX_SPACES}`);
                    }
                    values.spaces = value;
                }
            }
            update = { $set: values };
        }

        const lessons = app.locals.db.collection("lessons");
        const result = await lessons.updateOne(filter, update);
        if (!result.matchedCount) {
            const exists = await lessons.findOne({ id: lessonId });
            if (!exists) throw httpError(404, "Lesson not found");
            throw httpError(409, "Cannot change spaces beyond the allowed limit");
        }
        const lesson = await lessons.findOne({ id: lessonId }, { projection: { _id: 0 } });
        res.json({ message, lesson });
    } catch (error) {
        sendError(res, error, "Failed to update lesson");
    }
});

// Connect before accepting API requests.
async function startServer() {
    try {
        await client.connect();
        const db = client.db(process.env.DB_NAME);
        await db.command({ ping: 1 });
        app.locals.db = db;
        console.log("MongoDB connected successfully!");
        console.log(`Connected database: ${db.databaseName}`);
        app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        await client.close();
        process.exit(1);
    }
}

startServer();
