
/*
=========================================
LearnHub - CST3144 Full Stack Coursework
Express.js Backend Server
=========================================
*/

// =========================================
// 1. IMPORTS AND CONFIGURATION
// =========================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const { MongoClient } = require("mongodb");

const app = express();

const PORT = process.env.PORT || 3000;

// Maximum spaces per lesson
const MAX_SPACES = 5;


// =========================================
// 2. MIDDLEWARE
// =========================================

// Enable CORS for Vue frontend
app.use(cors());

// Parse JSON request bodies
app.use(express.json());

// Request logger
app.use((req, res, next) => {

    const currentTime = new Date().toISOString();

    console.log(
        `${currentTime} - ${req.method} ${req.path}`
    );

    next();

});


// =========================================
// 3. STATIC LESSON IMAGES
// =========================================

// Serve images from public/images
app.use(
    "/images",
    express.static(
        path.join(__dirname, "public", "images")
    )
);

// Handle missing images
app.use("/images", (req, res) => {

    res.status(404).json({
        message: "Image not found"
    });

});


// =========================================
// 4. ADMIN AUTHENTICATION
// =========================================

// Protect administrator-only endpoints
function requireAdmin(req, res, next) {

    const adminKey = process.env.ADMIN_API_KEY;

    const providedKey = req.get("x-admin-key");

    if (!adminKey || providedKey !== adminKey) {

        return res.status(401).json({
            message: "Unauthorized: Admin access required"
        });

    }

    next();

}


// =========================================
// 5. MONGODB CONNECTION
// =========================================

const client = new MongoClient(
    process.env.MONGODB_URI,
    {
        serverSelectionTimeoutMS: 10000
    }
);


// =========================================
// 6. GET /
// BACKEND STATUS
// =========================================

app.get("/", (req, res) => {

    res.status(200).json({
        message: "CST3144 Backend API is running"
    });

});


// =========================================
// 7. GET /lessons
// RETRIEVE AND SEARCH LESSONS
// =========================================

app.get("/lessons", async (req, res) => {

    try {

        const collection =
            req.app.locals.db.collection("lessons");


        // =====================================
        // GET SEARCH QUERY
        // =====================================

        // Example:
        // GET /lessons?search=art

        const search =
            typeof req.query.search === "string"
                ? req.query.search.trim().toLowerCase()
                : "";


        // =====================================
        // FETCH LESSONS FROM MONGODB
        // =====================================

        const lessons = await collection
            .find({})
            .project({ _id: 0 })
            .sort({ id: 1 })
            .toArray();


        // =====================================
        // RETURN ALL LESSONS
        // =====================================

        if (!search) {

            return res.status(200).json(lessons);

        }


        // =====================================
        // BACKEND SEARCH
        // =====================================

        const filteredLessons = lessons.filter(lesson => {

            const searchableFields = [
                lesson.subject,
                lesson.location,
                lesson.teacher,
                lesson.price,
                lesson.spaces
            ];

            return searchableFields.some(value => {

                return String(value ?? "")
                    .toLowerCase()
                    .includes(search);

            });

        });


        // Return matching lessons
        res.status(200).json(filteredLessons);

    } catch (error) {

        console.error(
            "Error retrieving lessons:",
            error.message
        );

        res.status(500).json({
            message: "Failed to retrieve lessons"
        });

    }

});


// =========================================
// 8. POST /orders
// CREATE BOOKINGS
// =========================================

app.post("/orders", async (req, res) => {

    const {
        name,
        phone,
        lessonIds
    } = req.body || {};


    // =====================================
    // VALIDATE CUSTOMER INFORMATION
    // =====================================

    const validName =
        typeof name === "string" &&
        /^[A-Za-z]+(?: [A-Za-z]+)*$/.test(
            name.trim()
        );

    const validPhone =
        typeof phone === "string" &&
        /^[0-9]+$/.test(
            phone.trim()
        );

    const validLessons =
        Array.isArray(lessonIds) &&
        lessonIds.length > 0 &&
        lessonIds.every(Number.isInteger);


    if (
        !validName ||
        !validPhone ||
        !validLessons
    ) {

        return res.status(400).json({
            message: "Invalid booking information"
        });

    }


    // =====================================
    // COUNT SELECTED LESSON QUANTITIES
    // =====================================

    const quantities = new Map();

    for (const id of lessonIds) {

        quantities.set(
            id,
            (quantities.get(id) || 0) + 1
        );

    }


    // =====================================
    // START MONGODB TRANSACTION
    // =====================================

    const session = client.startSession();

    try {

        const db = req.app.locals.db;

        const lessonsCollection =
            db.collection("lessons");

        const ordersCollection =
            db.collection("orders");


        // All booking operations must
        // succeed together.

        const booking = await session.withTransaction(
            async () => {


                // =================================
                // FETCH SELECTED LESSONS
                // =================================

                const uniqueIds = [
                    ...quantities.keys()
                ];

                const lessons = await lessonsCollection
                    .find(
                        {
                            id: {
                                $in: uniqueIds
                            }
                        },
                        {
                            session
                        }
                    )
                    .toArray();


                // =================================
                // VERIFY LESSON IDS
                // =================================

                if (
                    lessons.length !== uniqueIds.length
                ) {

                    const error = new Error(
                        "One or more lessons do not exist"
                    );

                    error.status = 400;

                    throw error;

                }


                // =================================
                // GET LESSON PRICES
                // =================================

                const prices = new Map(
                    lessons.map(lesson => [
                        lesson.id,
                        lesson.price
                    ])
                );


                // =================================
                // CALCULATE TOTAL
                // =================================

                const total = lessonIds.reduce(
                    (sum, id) => {

                        return sum + prices.get(id);

                    },
                    0
                );


                // =================================
                // DECREASE AVAILABLE SPACES
                // =================================

                for (
                    const [id, quantity]
                    of quantities
                ) {

                    const result =
                        await lessonsCollection.updateOne(
                            {
                                id: id,

                                spaces: {
                                    $gte: quantity
                                }
                            },
                            {
                                $inc: {
                                    spaces: -quantity
                                }
                            },
                            {
                                session
                            }
                        );


                    // =================================
                    // PREVENT OVERBOOKING
                    // =================================

                    if (result.matchedCount !== 1) {

                        const error = new Error(
                            `Not enough spaces for lesson ${id}`
                        );

                        error.status = 409;

                        throw error;

                    }

                }


                // =================================
                // PREPARE ORDER
                // =================================

                const order = {

                    name: name.trim(),

                    phone: phone.trim(),

                    lessonIds: [...lessonIds],

                    total: total,

                    createdAt: new Date()

                };


                // =================================
                // SAVE ORDER
                // =================================

                const result =
                    await ordersCollection.insertOne(
                        order,
                        {
                            session
                        }
                    );


                return {

                    orderId: result.insertedId,

                    total: total

                };

            }
        );


        // =====================================
        // RETURN BOOKING CONFIRMATION
        // =====================================

        res.status(201).json({

            message: "Order saved successfully",

            orderId: booking.orderId,

            total: booking.total

        });

    } catch (error) {

        console.error(
            "Booking error:",
            error.message
        );

        res.status(error.status || 500).json({

            message: error.status
                ? error.message
                : "Failed to save booking"

        });

    } finally {

        await session.endSession();

    }

});


// =========================================
// 9. GET /enrolment/:lessonid
// NEW ENROLMENT API
// =========================================

/*

This endpoint calculates how many spaces
have been purchased for a particular lesson.

Examples:

GET /enrolment/1001
GET /enrolment/1002
GET /enrolment/1003

The count is calculated using the
existing MongoDB orders collection.

It counts every occurrence of the lesson ID
inside the lessonIds arrays.

It does not modify lesson availability.

*/

app.get("/enrolment/:lessonid", async (req, res) => {

    try {

        // =====================================
        // VALIDATE LESSON ID
        // =====================================

        const lessonId = Number(
            req.params.lessonid
        );

        if (
            !Number.isSafeInteger(lessonId) ||
            lessonId <= 0
        ) {

            return res.status(400).json({
                message: "Invalid lesson ID"
            });

        }


        // =====================================
        // ACCESS MONGODB COLLECTIONS
        // =====================================

        const db = req.app.locals.db;

        const lessonsCollection =
            db.collection("lessons");

        const ordersCollection =
            db.collection("orders");


        // =====================================
        // CHECK LESSON EXISTS
        // =====================================

        const lesson = await lessonsCollection.findOne(
            {
                id: lessonId
            }
        );

        if (!lesson) {

            return res.status(404).json({
                message: "Lesson not found"
            });

        }


        // =====================================
        // COUNT PURCHASED LESSON SPACES
        // =====================================

        // Example order:
        //
        // {
        //     lessonIds: [1001, 1001, 1002]
        // }
        //
        // This represents:
        // - Two spaces purchased for lesson 1001
        // - One space purchased for lesson 1002
        //
        // $unwind counts each array entry separately.

        const results = await ordersCollection
            .aggregate([
                {
                    $unwind: "$lessonIds"
                },
                {
                    $match: {
                        lessonIds: lessonId
                    }
                },
                {
                    $count: "totalEnrolments"
                }
            ])
            .toArray();


        // =====================================
        // GET TOTAL ENROLMENTS
        // =====================================

        const totalEnrolments =
            results.length > 0
                ? results[0].totalEnrolments
                : 0;


        // =====================================
        // RETURN ENROLMENT INFORMATION
        // =====================================

        res.status(200).json({

            lessonId: lessonId,

            totalEnrolments: totalEnrolments

        });

    } catch (error) {

        console.error(
            "Enrolment error:",
            error.message
        );

        res.status(500).json({
            message: "Failed to retrieve enrolments"
        });

    }

});


// =========================================
// 10. PUT /lessons/:id
// ADMINISTRATOR ONLY
// =========================================

/*

This endpoint supports:

A. Increase or decrease available spaces

{
    "change": 1
}

{
    "change": -1
}


B. Set available spaces directly

{
    "spaces": 5
}


C. Update lesson details

{
    "subject": "Science",
    "teacher": "Aisha Khan",
    "location": "Rose Hill",
    "price": 450,
    "spaces": 5,
    "icon": "fa fa-flask"
}

Administrator authentication is required.

*/

app.put(
    "/lessons/:id",
    requireAdmin,
    async (req, res) => {

        try {

            // =================================
            // VALIDATE LESSON ID
            // =================================

            const lessonId = Number(req.params.id);

            if (
                !Number.isInteger(lessonId) ||
                lessonId <= 0
            ) {

                return res.status(400).json({
                    message: "Invalid lesson ID"
                });

            }


            // =================================
            // VALIDATE REQUEST BODY
            // =================================

            const body = req.body;

            if (
                !body ||
                typeof body !== "object" ||
                Array.isArray(body) ||
                Object.keys(body).length === 0
            ) {

                return res.status(400).json({
                    message: "Invalid lesson update data"
                });

            }


            // =================================
            // ACCESS LESSONS COLLECTION
            // =================================

            const collection =
                req.app.locals.db.collection("lessons");

            let updateOperation;

            const filter = {
                id: lessonId
            };

            let successMessage =
                "Lesson updated successfully";


            // =================================
            // OPTION A: CHANGE SPACES BY +/-1
            // =================================

            if (
                Object.prototype.hasOwnProperty.call(
                    body,
                    "change"
                )
            ) {

                const keys = Object.keys(body);

                if (
                    keys.length !== 1 ||
                    !Number.isInteger(body.change) ||
                    ![-1, 1].includes(body.change)
                ) {

                    return res.status(400).json({
                        message: "Invalid space change"
                    });

                }

                const change = body.change;


                // Prevent availability from
                // going below 0 or above 5.

                filter.spaces =
                    change === -1
                        ? { $gt: 0 }
                        : { $lt: MAX_SPACES };


                updateOperation = {
                    $inc: {
                        spaces: change
                    }
                };

                successMessage =
                    "Available spaces updated successfully";

            } else {

                // =================================
                // OPTION B: UPDATE LESSON FIELDS
                // =================================

                const allowedFields = [
                    "subject",
                    "teacher",
                    "location",
                    "price",
                    "spaces",
                    "icon"
                ];

                const providedFields =
                    Object.keys(body);


                // =================================
                // REJECT UNKNOWN FIELDS
                // =================================

                const invalidField =
                    providedFields.find(
                        field => !allowedFields.includes(field)
                    );

                if (invalidField) {

                    return res.status(400).json({
                        message:
                            `Field "${invalidField}" cannot be updated`
                    });

                }

                const updates = {};


                // =================================
                // VALIDATE SUBJECT
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "subject"
                    )
                ) {

                    if (
                        typeof body.subject !== "string" ||
                        !body.subject.trim() ||
                        body.subject.trim().length > 100
                    ) {

                        return res.status(400).json({
                            message: "Invalid subject"
                        });

                    }

                    updates.subject =
                        body.subject.trim();

                }


                // =================================
                // VALIDATE TEACHER
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "teacher"
                    )
                ) {

                    if (
                        typeof body.teacher !== "string" ||
                        !body.teacher.trim() ||
                        body.teacher.trim().length > 100
                    ) {

                        return res.status(400).json({
                            message: "Invalid teacher name"
                        });

                    }

                    updates.teacher =
                        body.teacher.trim();

                }


                // =================================
                // VALIDATE LOCATION
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "location"
                    )
                ) {

                    if (
                        typeof body.location !== "string" ||
                        !body.location.trim() ||
                        body.location.trim().length > 100
                    ) {

                        return res.status(400).json({
                            message: "Invalid location"
                        });

                    }

                    updates.location =
                        body.location.trim();

                }


                // =================================
                // VALIDATE PRICE
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "price"
                    )
                ) {

                    if (
                        typeof body.price !== "number" ||
                        !Number.isFinite(body.price) ||
                        body.price < 0
                    ) {

                        return res.status(400).json({
                            message: "Invalid lesson price"
                        });

                    }

                    updates.price = body.price;

                }


                // =================================
                // VALIDATE SPACES
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "spaces"
                    )
                ) {

                    if (
                        !Number.isInteger(body.spaces) ||
                        body.spaces < 0 ||
                        body.spaces > MAX_SPACES
                    ) {

                        return res.status(400).json({
                            message:
                                `Spaces must be an integer between 0 and ${MAX_SPACES}`
                        });

                    }

                    updates.spaces = body.spaces;

                }


                // =================================
                // VALIDATE ICON
                // =================================

                if (
                    Object.prototype.hasOwnProperty.call(
                        body,
                        "icon"
                    )
                ) {

                    if (
                        typeof body.icon !== "string" ||
                        !body.icon.trim() ||
                        body.icon.trim().length > 100
                    ) {

                        return res.status(400).json({
                            message: "Invalid lesson icon"
                        });

                    }

                    updates.icon =
                        body.icon.trim();

                }


                // =================================
                // PREPARE UPDATE
                // =================================

                updateOperation = {
                    $set: updates
                };

            }


            // =================================
            // UPDATE MONGODB
            // =================================

            const result = await collection.updateOne(
                filter,
                updateOperation
            );


            // =================================
            // HANDLE MISSING LESSON
            // =================================

            if (result.matchedCount === 0) {

                const lesson = await collection.findOne({
                    id: lessonId
                });

                if (!lesson) {

                    return res.status(404).json({
                        message: "Lesson not found"
                    });

                }


                return res.status(409).json({
                    message:
                        "Cannot change spaces beyond the allowed limit"
                });

            }


            // =================================
            // GET UPDATED LESSON
            // =================================

            const updatedLesson =
                await collection.findOne(
                    {
                        id: lessonId
                    },
                    {
                        projection: {
                            _id: 0
                        }
                    }
                );


            // =================================
            // RETURN SUCCESS
            // =================================

            res.status(200).json({

                message: successMessage,

                lesson: updatedLesson

            });

        } catch (error) {

            console.error(
                "Lesson update error:",
                error.message
            );

            res.status(500).json({
                message: "Failed to update lesson"
            });

        }

    }
);


// =========================================
// 11. START SERVER
// =========================================

async function startServer() {

    try {

        // Connect to MongoDB Atlas
        await client.connect();


        // Select existing database
        const db = client.db(
            process.env.DB_NAME
        );


        // Verify database connection
        await db.command({
            ping: 1
        });


        // Make MongoDB available to routes
        app.locals.db = db;


        console.log(
            "MongoDB connected successfully!"
        );


        // Start Express
        app.listen(PORT, () => {

            console.log(
                `Server running at http://localhost:${PORT}`
            );

        });

    } catch (error) {

        console.error(
            "MongoDB connection failed:",
            error.message
        );

        await client.close();

        process.exit(1);

    }

}


// =========================================
// START LEARNHUB BACKEND
// =========================================

startServer();
