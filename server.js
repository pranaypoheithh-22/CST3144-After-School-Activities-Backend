
/*
=========================================
CST3144 - After School Activities
Express.js Backend Server
=========================================
*/

// Load environment variables
require("dotenv").config();

// Import required packages
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

// Import path for static images
const path = require("path");

// Create Express application
const app = express();

// Server port
const PORT = process.env.PORT || 3000;


// =========================================
// MIDDLEWARE
// =========================================

// Allow frontend requests
app.use(cors());

// Allow JSON request bodies
app.use(express.json());

// Log incoming API requests
app.use((req, res, next) => {

    const currentTime = new Date().toISOString();

    console.log(
        `${currentTime} - ${req.method} ${req.path}`
    );

    next();

});


// =========================================
// STATIC IMAGE MIDDLEWARE
// =========================================

// Serve lesson images from public/images
app.use(
    "/images",
    express.static(
        path.join(__dirname, "public", "images")
    )
);

// Return 404 when an image does not exist
app.use("/images", (req, res) => {

    res.status(404).json({
        message: "Image not found"
    });

});


// =========================================
// ADMIN AUTHENTICATION
// =========================================

// Protect administrator-only routes
function requireAdmin(req, res, next) {

    // Secret key stored in .env
    const adminKey = process.env.ADMIN_API_KEY;

    // Key provided in the request header
    const providedKey = req.get("x-admin-key");

    // Reject requests without a valid key
    if (!adminKey || providedKey !== adminKey) {

        return res.status(401).json({
            message: "Unauthorized: Admin access required"
        });

    }

    // Continue to the protected route
    next();

}


// =========================================
// MONGODB CONNECTION
// =========================================

// Create MongoDB Atlas client
const client = new MongoClient(
    process.env.MONGODB_URI,
    {
        serverSelectionTimeoutMS: 10000
    }
);


// =========================================
// GET / - TEST BACKEND
// =========================================

app.get("/", (req, res) => {

    res.json({
        message: "CST3144 Backend API is running"
    });

});


// =========================================
// GET /lessons
// Retrieve all lessons from MongoDB
// =========================================

app.get("/lessons", async (req, res) => {

    try {

        // Access lessons collection
        const collection =
            req.app.locals.db.collection("lessons");

        // Retrieve lessons in ID order
        const lessons = await collection
            .find({})
            .project({ _id: 0 })
            .sort({ id: 1 })
            .toArray();

        // Return lessons as JSON
        res.json(lessons);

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
// POST /orders
// Save bookings and reduce spaces
// =========================================

app.post("/orders", async (req, res) => {

    // Get information from frontend
    const {
        name,
        phone,
        lessonIds
    } = req.body || {};


    // =====================================
    // VALIDATE BOOKING INFORMATION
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
    // COUNT SELECTED LESSONS
    // =====================================

    // A customer may book multiple spaces
    // for the same lesson.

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

        // Access database collections
        const db = req.app.locals.db;

        const lessonsCollection =
            db.collection("lessons");

        const ordersCollection =
            db.collection("orders");

        // All booking operations must succeed
        // together or be rolled back.

        const booking = await session.withTransaction(
            async () => {

                // Get unique lesson IDs
                const uniqueIds = [
                    ...quantities.keys()
                ];


                // =================================
                // RETRIEVE SELECTED LESSONS
                // =================================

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
                // CHECK LESSONS EXIST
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
                // CALCULATE TOTAL PRICE
                // =================================

                // Read actual prices from MongoDB
                const prices = new Map(
                    lessons.map(lesson => [
                        lesson.id,
                        lesson.price
                    ])
                );

                const total = lessonIds.reduce(
                    (sum, id) => {

                        return sum + prices.get(id);

                    },
                    0
                );


                // =================================
                // UPDATE AVAILABLE SPACES
                // =================================

                for (
                    const [id, quantity]
                    of quantities
                ) {

                    // Only update when enough
                    // spaces are still available.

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


                    // Reject overbooking
                    if (result.matchedCount !== 1) {

                        const error = new Error(
                            `Not enough spaces for lesson ${id}`
                        );

                        error.status = 409;

                        throw error;

                    }

                }


                // =================================
                // CREATE BOOKING DOCUMENT
                // =================================

                const order = {

                    name: name.trim(),

                    phone: phone.trim(),

                    lessonIds: [...lessonIds],

                    total: total,

                    createdAt: new Date()

                };


                // =================================
                // SAVE ORDER TO MONGODB
                // =================================

                const result =
                    await ordersCollection.insertOne(
                        order,
                        {
                            session
                        }
                    );


                // =================================
                // RETURN BOOKING DETAILS
                // =================================

                return {

                    orderId: result.insertedId,

                    total: total

                };

            }
        );


        // =====================================
        // SUCCESSFUL BOOKING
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

        // Return meaningful error status
        res.status(error.status || 500).json({

            message: error.status
                ? error.message
                : "Failed to save booking"

        });

    } finally {

        // Close MongoDB session
        await session.endSession();

    }

});


// =========================================
// PUT /lessons/:id
// ADMIN ONLY - Update available spaces
// =========================================

// requireAdmin protects this route.

app.put(
    "/lessons/:id",
    requireAdmin,
    async (req, res) => {

        try {

            // Get lesson ID
            const lessonId =
                Number(req.params.id);

            // Get requested change
            const change =
                req.body?.change;


            // =================================
            // VALIDATE REQUEST
            // =================================

            if (
                !Number.isInteger(lessonId) ||
                !Number.isInteger(change) ||
                ![-1, 1].includes(change)
            ) {

                return res.status(400).json({
                    message:
                        "Invalid lesson ID or space change"
                });

            }


            // =================================
            // ACCESS LESSONS COLLECTION
            // =================================

            const collection =
                req.app.locals.db.collection(
                    "lessons"
                );


            // =================================
            // PREVENT INVALID SPACE VALUES
            // =================================

            // Maximum capacity is 5 spaces.
            // Minimum availability is 0.

            const spaceCondition =
                change === -1
                    ? { $gt: 0 }
                    : { $lt: 5 };


            // =================================
            // UPDATE LESSON
            // =================================

            const result =
                await collection.updateOne(

                    {
                        id: lessonId,

                        spaces: spaceCondition
                    },

                    {
                        $inc: {
                            spaces: change
                        }
                    }

                );


            // =================================
            // CHECK UPDATE RESULT
            // =================================

            if (result.matchedCount === 0) {

                const lesson =
                    await collection.findOne({
                        id: lessonId
                    });

                return res.status(
                    lesson ? 409 : 404
                ).json({

                    message: lesson
                        ? "Cannot change spaces beyond the allowed limit"
                        : "Lesson not found"

                });

            }


            // =================================
            // RETRIEVE UPDATED LESSON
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


            // Return updated information
            res.json({

                message:
                    "Available spaces updated successfully",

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
// START SERVER
// =========================================

async function startServer() {

    try {

        // Connect to MongoDB Atlas
        await client.connect();

        // Select database
        const db = client.db(
            process.env.DB_NAME
        );

        // Verify MongoDB connection
        await db.command({
            ping: 1
        });

        // Make database available
        // to Express routes
        app.locals.db = db;

        console.log(
            "MongoDB connected successfully!"
        );

        // Start Express server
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
// RUN SERVER
// =========================================

startServer();
