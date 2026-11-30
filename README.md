# LearnHub — Backend API

## CST3144 Full Stack Development Coursework

LearnHub is a full-stack after-school activities booking application developed for CST3144 coursework.

This repository contains the backend application developed using Node.js, Express.js and MongoDB Atlas.

The backend connects the Vue.js frontend to MongoDB Atlas through a REST API. It retrieves lesson information, processes customer bookings, updates available spaces and provides administrator-protected lesson management.

## Live Application

**Backend GitHub Repository:**

https://github.com/pranaypoheithh-22/CST3144-After-School-Activities-Backend

**Live Backend (Render):**

https://cst3144-after-school-activities-backend.onrender.com

**GET All Lessons:**

https://cst3144-after-school-activities-backend.onrender.com/lessons

**Frontend GitHub Repository:**

https://github.com/pranaypoheithh-22/CST3144-After-School-Activities-Frontend

**Live Frontend (GitHub Pages):**

https://pranaypoheithh-22.github.io/CST3144-After-School-Activities-Frontend/

## Technologies Used

- Node.js
- Express.js
- MongoDB Atlas
- MongoDB Native Node.js Driver
- JavaScript
- CORS
- dotenv
- Git and GitHub
- Render
- Postman

## Backend Features

The backend provides:

- REST API endpoints.
- Lesson information retrieval.
- Customer booking creation.
- Customer information validation.
- Automatic lesson availability updates.
- Overbooking prevention.
- MongoDB transactions.
- Administrator-protected lesson updates.
- Teacher information management.
- Static lesson image serving.
- HTTP request logging.
- JSON error responses.
- Communication with the Vue.js frontend.

## MongoDB Database

**Database Name:** CST3144

The application connects to MongoDB Atlas using the native MongoDB Node.js driver.

### 1. Lessons Collection

The `lessons` collection stores information about available after-school lessons.

Each lesson contains:

- id
- subject
- teacher
- location
- price
- spaces
- icon

The database currently contains 10 lessons.

### Available Lessons

1. Art
2. Mathematics
3. Science
4. Music
5. Football
6. Computer Science
7. English
8. Photography
9. Geography
10. Dance

The current implementation supports a maximum availability of 10 spaces per lesson.

Available spaces decrease when customers successfully complete bookings.

### 2. Orders Collection

The `orders` collection stores customer bookings.

Each order contains:

- _id
- name
- phone
- lessonIds
- total
- createdAt

Orders are saved in MongoDB Atlas when customers successfully complete checkout.

## REST API Endpoints

### 1. GET /

**Purpose:** Check whether the backend server is running.

**Method:** GET

**Endpoint:** `/`

Example response:

`{"message":"CST3144 Backend API is running"}`

### 2. GET /lessons

**Purpose:** Retrieve all lessons from MongoDB Atlas.

**Method:** GET

**Endpoint:** `/lessons`

The backend:

1. Connects to the lessons collection.
2. Retrieves the lesson documents.
3. Sorts the lessons by ID.
4. Returns the results as JSON.

The Vue.js frontend uses this endpoint to display the lesson list.

### 3. POST /orders

**Purpose:** Create and save customer bookings.

**Method:** POST

**Endpoint:** `/orders`

**Example request body:**

`{"name":"Test Student","phone":"12345678","lessonIds":[1001,1002]}`

The backend performs the following operations:

1. Receives the customer name, phone number and selected lesson IDs.
2. Validates the customer information.
3. Checks whether the selected lessons exist.
4. Calculates the total price using lesson prices stored in MongoDB.
5. Checks whether sufficient spaces are available.
6. Decreases available spaces for the booked lessons.
7. Saves the customer booking in the orders collection.
8. Returns a booking confirmation containing the order ID and total price.

### Booking Validation

The backend validates the following:

**Customer Name:**
- Must contain letters and spaces only.
- Cannot be empty.

**Phone Number:**
- Must contain digits only.
- Cannot be empty.

**Lesson IDs:**
- Must be provided as an array.
- Must contain at least one lesson ID.
- Must contain integer lesson IDs.

Invalid booking requests return HTTP 400.

Requests exceeding the available spaces return HTTP 409.

### MongoDB Transactions

MongoDB transactions are used during booking operations.

The transaction ensures that the lesson availability updates and order creation succeed together.

If a booking cannot be completed, the transaction is rolled back.

This helps prevent incomplete bookings and inconsistent availability.

### 4. PUT /lessons/:id

**Purpose:** Update lesson information.

**Method:** PUT

**Endpoint:** `/lessons/:id`

Example endpoint:

`/lessons/1003`

This endpoint is protected by administrator authentication.

### Updating Lesson Information

The API supports updating the following fields:

- subject
- teacher
- location
- price
- spaces
- icon

**Example request body:**

`{"subject":"Science","teacher":"Aisha Khan","location":"Rose Hill","price":450,"spaces":10,"icon":"fa fa-flask"}`

### Updating Available Spaces

The API supports two methods of changing lesson availability.

**Method A — Increase or decrease spaces**

Increase by one:

`{"change":1}`

Decrease by one:

`{"change":-1}`

**Method B — Set an exact number of spaces**

Example:

`{"spaces":5}`

The current implementation allows available spaces between 0 and 10.

Invalid values are rejected.

If the lesson does not exist, the server returns HTTP 404.

Requests exceeding the permitted availability limits are rejected.

### Administrator Authentication

The PUT endpoint requires an administrator API key.

Requests must include the following HTTP header:

**Header name:** `x-admin-key`

**Header value:** The administrator API key configured on the backend.

The administrator key is stored in the `ADMIN_API_KEY` environment variable.

The actual key must never be included in source code or committed to GitHub.

Unauthorized requests return HTTP 401.

### 5. GET /images/:filename

**Purpose:** Serve lesson images.

**Method:** GET

Example endpoint:

`/images/1001.jpg`

The images are stored in:

`public/images/`

The backend uses Express static middleware to serve these files.

If an image does not exist, the server returns HTTP 404 with a JSON error message.

## Express Middleware

### 1. CORS Middleware

CORS middleware allows the Vue.js frontend to communicate with the Express.js backend.

### 2. JSON Middleware

`express.json()` is used to process JSON request bodies sent by the frontend and Postman.

### 3. Request Logger Middleware

The backend includes custom middleware that logs incoming HTTP requests.

The logger records:

- Request timestamp
- HTTP method
- Requested path

Example:

`2026-11-30T06:53:24.362Z - GET /images/1001.jpg`

These logs can be viewed in the Render dashboard.

### 4. Static File Middleware

Express static middleware serves lesson images from the `public/images` directory.

A separate middleware function returns a JSON 404 response when an image cannot be found.

## Frontend and Backend Communication

The Vue.js frontend communicates with the backend using JavaScript `fetch()`.

### Retrieving Lessons

The frontend sends a GET request to `/lessons`.

The backend retrieves lessons from MongoDB Atlas and returns the data as JSON.

### Creating Bookings

The frontend sends a POST request to `/orders`.

The backend validates the booking, updates availability and saves the order.

After a successful booking, the frontend requests the latest lessons to display the updated availability.

### Updating Lesson Information

The administrator-protected PUT endpoint supports changing lesson information and setting an exact number of available spaces.

Administrative updates are tested using Postman.

## Postman API Testing

The backend has been tested using Postman.

The exported Postman collection is stored in:

`postman/Learnhub_Postman_collection.json`

### Postman Requests

The collection contains requests for:

1. Get All Lessons.
2. Backend Status.
3. Create Bookings.
4. Update Lesson Availability.
5. Invalid Booking Test.
6. Overbooking Prevention Test.
7. Lesson Image.
8. Missing Image Test.

### Test Results

The following functionality has been tested:

- Successfully retrieving lessons.
- Checking backend availability.
- Creating customer bookings.
- Rejecting invalid booking information.
- Preventing overbooking.
- Updating lesson information.
- Setting exact available spaces.
- Retrieving lesson images.
- Returning 404 for missing images.

The administrator request uses the Postman variable `{{adminApiKey}}`.

The actual administrator key must be configured privately in Postman and must not be included in the exported collection.

## Project Structure

**cst3144-backend/**

- `server.js` — Main Express.js backend application.
- `Teachers.js` — Script used to populate teacher information.
- `seedLessons.js` — Script for seeding lesson data.
- `package.json` — Project configuration and dependencies.
- `package-lock.json` — Dependency lockfile.
- `.gitignore` — Specifies files excluded from Git.
- `README.md` — Backend documentation.

**public/images/**

Contains the 10 lesson images:

- 1001.jpg
- 1002.jpg
- 1003.jpg
- 1004.jpg
- 1005.jpg
- 1006.jpg
- 1007.jpg
- 1008.jpg
- 1009.jpg
- 1010.jpg

**postman/**

Contains:

- `Learnhub_Postman_collection.json`

## Environment Variables

The backend uses environment variables to store configuration information.

Required variables:

- `MONGODB_URI`
- `DB_NAME`
- `ADMIN_API_KEY`

Optional variable:

- `PORT`

The `.env` file is used for local configuration and must remain private.

It must not be uploaded to GitHub or included in the coursework submission.

## Running the Backend Locally

1. Clone or download the backend GitHub repository.
2. Open the project folder in Visual Studio Code.
3. Open a terminal in the backend directory.
4. Install dependencies using `npm install`.
5. Create and configure the private `.env` file.
6. Start the application using `npm start`.
7. Open `http://localhost:3000` to check the server.
8. Open `http://localhost:3000/lessons` to retrieve lesson information.

The backend connects to MongoDB Atlas using the configured connection string.

## Deployment

The backend is hosted on Render.

The deployed application uses Node.js and Express.js.

Render environment variables provide the MongoDB connection string, database name and administrator API key.

The frontend is hosted separately using GitHub Pages.

## Security

The backend implements the following security measures:

- MongoDB credentials are stored in environment variables.
- Administrator-only routes require authentication.
- Booking information is validated.
- Lesson availability is checked before bookings are completed.
- MongoDB transactions help prevent inconsistent booking records.
- Overbooking is prevented.
- Invalid requests return appropriate HTTP error responses.
- Sensitive credentials are excluded from GitHub.

## Testing and Verification

The backend has been tested through:

- Postman requests.
- Local Express.js server testing.
- Render deployment testing.
- MongoDB Atlas integration.
- Frontend booking submissions.
- HTTP request logging.
- Lesson image requests.

The frontend has successfully submitted bookings through the deployed backend.

The backend successfully stores booking information in MongoDB Atlas and updates available spaces.

## Coursework Information

**Module:** CST3144 — Full Stack Development

**Academic Year:** 2026–2027

**Project:** After-School Activities

**Application Name:** LearnHub

**Backend Framework:** Express.js

**Runtime:** Node.js

**Database:** MongoDB Atlas

**Hosting Platform:** Render