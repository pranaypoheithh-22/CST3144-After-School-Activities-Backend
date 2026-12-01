
require("dotenv").config();

const { MongoClient } = require("mongodb");

const lessons = [
    {
        id: 1001,
        subject: "Art",
        teacher: "Priya Ram",
        location: "Curepipe",
        price: 400,
        spaces: 5,
        icon: "fa fa-paint-brush"
    },
    {
        id: 1002,
        subject: "Mathematics",
        teacher: "Kevin Wong",
        location: "Quatre Bornes",
        price: 350,
        spaces: 5,
        icon: "fa fa-calculator"
    },
    {
        id: 1003,
        subject: "Science",
        teacher: "Aisha Khan",
        location: "Rose Hill",
        price: 450,
        spaces: 5,
        icon: "fa fa-flask"
    },
    {
        id: 1004,
        subject: "Music",
        teacher: "Daniel Laurent",
        location: "Vacoas",
        price: 500,
        spaces: 5,
        icon: "fa fa-music"
    },
    {
        id: 1005,
        subject: "Football",
        teacher: "Jason Pierre",
        location: "Moka",
        price: 300,
        spaces: 5,
        icon: "fa fa-futbol-o"
    },
    {
        id: 1006,
        subject: "Computer Science",
        teacher: "Neha Shah",
        location: "Port Louis",
        price: 550,
        spaces: 5,
        icon: "fa fa-laptop"
    },
    {
        id: 1007,
        subject: "English",
        teacher: "Emma Thomas",
        location: "Phoenix",
        price: 350,
        spaces: 5,
        icon: "fa fa-book"
    },
    {
        id: 1008,
        subject: "Photography",
        teacher: "David Chen",
        location: "Beau Bassin",
        price: 500,
        spaces: 5,
        icon: "fa fa-camera"
    },
    {
        id: 1009,
        subject: "Geography",
        teacher: "Sofia Patel",
        location: "Curepipe",
        price: 350,
        spaces: 5,
        icon: "fa fa-globe"
    },
    {
        id: 1010,
        subject: "Dance",
        teacher: "Maya Singh",
        location: "Quatre Bornes",
        price: 400,
        spaces: 5,
        icon: "fa fa-child"
    }
];

// Insert initial lessons into an empty MongoDB collection.
async function seedLessons() {
    const client = new MongoClient(process.env.MONGODB_URI);

    try {
        if (!process.env.DB_NAME) {
            throw new Error("DB_NAME is not configured");
        }

        await client.connect();

        const db = client.db(process.env.DB_NAME);
        const collection = db.collection("lessons");

        console.log("Connected database:", db.databaseName);

        // Protect lessons that already exist.
        const existingCount = await collection.countDocuments();

        if (existingCount > 0) {
            console.log("Lessons already exist. No changes made.");
            return;
        }

        const result = await collection.insertMany(lessons);

        console.log(`${result.insertedCount} lessons inserted successfully!`);

    } catch (error) {
        console.error("Error:", error.message);

    } finally {
        await client.close();
    }
}

seedLessons();
