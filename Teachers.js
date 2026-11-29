
require("dotenv").config();

const { MongoClient } = require("mongodb");

const client = new MongoClient(
    process.env.MONGODB_URI
);

// Fictional teacher names for all 10 lessons
const teachers = [
    { id: 1001, teacher: "Priya Ram" },
    { id: 1002, teacher: "Kevin Wong" },
    { id: 1003, teacher: "Aisha Khan" },
    { id: 1004, teacher: "Daniel Laurent" },
    { id: 1005, teacher: "Jason Pierre" },
    { id: 1006, teacher: "Neha Shah" },
    { id: 1007, teacher: "Emma Thomas" },
    { id: 1008, teacher: "David Chen" },
    { id: 1009, teacher: "Sofia Patel" },
    { id: 1010, teacher: "Maya Singh" }
];

async function addTeachers() {
    try {
        await client.connect();

        console.log("Connected to MongoDB!");

        const db = client.db(process.env.DB_NAME);
        const lessons = db.collection("lessons");

        for (const item of teachers) {
            const result = await lessons.updateOne(
                { id: item.id },
                {
                    $set: {
                        teacher: item.teacher
                    }
                }
            );

            if (result.matchedCount === 1) {
                console.log(
                    `Lesson ${item.id}: ${item.teacher}`
                );
            } else {
                console.log(
                    `Lesson ${item.id}: Not found`
                );
            }
        }

        console.log("Teacher updates finished!");
    } catch (error) {
        console.error(
            "Error updating teachers:",
            error.message
        );
    } finally {
        await client.close();
    }
}

addTeachers();
