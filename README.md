# LearnHub — Backend API

## CST3144 Full Stack Development Coursework

LearnHub is an after-school activities booking application developed using Vue.js, Node.js, Express.js and MongoDB Atlas.

This repository contains the backend server, which manages lessons, bookings, available spaces and enrolments.

The backend communicates with the Vue.js frontend through a REST API.

## 1. Project Links

**Backend GitHub Repository:**

https://github.com/pranaypoheithh-22/CST3144-After-School-Activities-Backend

**Frontend GitHub Repository:**

https://github.com/pranaypoheithh-22/CST3144-After-School-Activities-Frontend

**Live Frontend — GitHub Pages:**

https://pranaypoheithh-22.github.io/CST3144-After-School-Activities-Frontend/

**Live Backend — Render:**

https://m01013276-learnhub-cst3144-qikr.onrender.com

**Lessons API:**

https://m01013276-learnhub-cst3144-qikr.onrender.com/lessons

The Render URL includes student number M01013276, as required by the coursework.

## 2. Technologies Used

- Node.js — Runs the backend server.
- Express.js — Creates the REST API.
- MongoDB Atlas — Stores lessons and bookings.
- MongoDB Node.js Driver — Connects Express to MongoDB.
- dotenv — Loads environment variables.
- CORS — Allows frontend requests.
- JavaScript — Implements backend functionality.
- Git and GitHub — Version control.
- Render — Backend deployment.
- Postman — API testing.

## 3. MongoDB Database

**Production database:** CST3144

**Development test database:** CST3144_PUT_TEST

The backend uses two collections.

### Lessons Collection

The `lessons` collection stores:

- id
- subject
- teacher
- location
- price
- spaces
- icon

There are 10 lessons:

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

Each lesson initially has 5 available spaces.

When a customer successfully books a lesson, the available spaces decrease.

### Orders Collection

The `orders` collection stores customer booking information:

- Booking ID
- Customer name
- Phone number
- Selected lesson IDs
- Total price
- Creation date

New two-step bookings also store their status, token hash and confirmation expiry.

Legacy orders created by the original checkout may not have a status field.

## 4. REST API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Check backend status |
| GET | `/lessons` | Retrieve lessons |
| GET | `/lessons?search=Science` | Search lessons |
| POST | `/orders` | Create or prepare a booking |
| PUT | `/lessons/:id` | Confirm booking or update lesson information |
| GET | `/enrolment/:lessonid` | Count confirmed enrolments |
| GET | `/images/:filename` | Serve lesson images |

### GET /lessons

Retrieves all lessons from MongoDB.

The backend returns the lesson information in JSON format.

The frontend uses this information to display lesson cards.

### Backend Search

The backend supports searching lessons using:

`GET /lessons?search=Science`

It searches lesson subjects, locations, teachers, prices and available spaces.

Matching lessons are returned to the frontend.

### POST /orders

Receives customer information and selected lesson IDs.

Example two-step booking request:

`{"name":"Test Student","phone":"51234567","lessonIds":[1001,1002],"bookingFlow":"two-step"}`

The backend:

1. Validates customer information.
2. Checks the selected lessons.
3. Checks available spaces.
4. Calculates the total price.
5. Creates a pending order.
6. Returns a booking ID and confirmation token.

The backend also supports the original POST-only checkout for compatibility with older frontend versions.

### PUT /lessons/:id — Booking Confirmation

The updated Vue frontend confirms bookings using PUT.

Example request:

`PUT /lessons/1001`

Request body:

`{"action":"confirm-booking","bookingId":"BOOKING_ID","confirmationToken":"CONFIRMATION_TOKEN"}`

The backend verifies the booking and confirmation token.

It then confirms the order and decreases available spaces using a MongoDB transaction.

The process prevents the same booking confirmation from deducting spaces twice.

If the booking cannot be completed, the transaction is rolled back.

### PUT /lessons/:id — Administrator Updates

Administrators can update lesson information.

Supported fields:

- subject
- teacher
- location
- price
- spaces
- icon

They can also increase or decrease availability by one space.

Examples:

`{"change":-1}`

`{"change":1}`

`{"spaces":5}`

Available spaces must remain between 0 and 5.

Administrator requests require the `x-admin-key` HTTP header.

The administrator key is stored privately in the `ADMIN_API_KEY` environment variable.

### GET /enrolment/:lessonid

Returns the number of confirmed enrolments for a lesson.

Example:

`GET /enrolment/1001`

The backend counts bookings containing the selected lesson ID.

Pending bookings are excluded. Historical bookings without a status field are included.

The enrolment count represents recorded bookings, so it may differ from the number of currently unavailable spaces.

### GET /images/:filename

The backend serves lesson images from `public/images/`.

Example:

`GET /images/1001.jpg`

If an image does not exist, the backend returns HTTP 404.

## 5. Booking Validation

The backend validates all booking requests.

**Customer name:** Letters and spaces only.

**Phone number:** Digits only.

**Lesson IDs:** Must be valid positive integers in a nonempty array.

The backend rejects invalid requests and prevents bookings that exceed available spaces.

Common HTTP responses include:

- 200 — Successful request.
- 201 — Booking created.
- 400 — Invalid information.
- 401 — Unauthorized request.
- 404 — Resource not found.
- 409 — Booking conflict or insufficient spaces.
- 410 — Booking confirmation expired.
- 500 — Server error.

## 6. Express Middleware

The backend uses:

**CORS:** Allows the frontend to communicate with the backend.

**express.json():** Reads JSON request bodies.

**Request Logger:** Displays the date, HTTP method and requested path.

**express.static():** Serves lesson images.

## 7. Project Structure

The backend repository includes:

- `server.js` — Main Express application and API routes.
- `seedLessons.js` — Inserts the initial lessons into an empty collection.
- `teachers.js` — Adds teacher names to existing lessons.
- `package.json` — Project settings and dependencies.
- `package-lock.json` — Dependency versions.
- `README.md` — Backend documentation.
- `.gitignore` — Excludes private and unnecessary files.
- `public/images/` — Lesson images.
- `postman/` — Postman collection for API testing.

The private `.env` file is used locally and is not committed to GitHub.

## 8. Environment Variables

Required variables:

- `MONGODB_URI` — MongoDB Atlas connection string.
- `DB_NAME` — Database name.
- `ADMIN_API_KEY` — Administrator authentication key.

Optional variable:

- `PORT` — Server port.

These values are configured privately in the local environment or Render.

## 9. Running the Backend Locally

1. Clone the backend repository.
2. Open the folder in Visual Studio Code.
3. Install dependencies using `npm install`.
4. Configure the private `.env` file.
5. Run `npm start`.
6. Open `http://localhost:3000/lessons` to retrieve lessons.

Use the separate test database when performing booking tests so production data is not affected.

## 10. Deployment

The backend is deployed as a Node.js Web Service on Render.

Render installs dependencies and starts the Express server.

The backend connects to MongoDB Atlas using environment variables.

The frontend is hosted separately on GitHub Pages.

## 11. Security

The backend uses several protections:

- MongoDB credentials are stored in environment variables.
- Administrator updates require an API key.
- Customer information is validated.
- Lesson availability is checked before bookings.
- MongoDB transactions protect multi-lesson booking updates.
- Confirmation tokens authorize pending bookings.
- Repeated confirmation of the same booking does not deduct spaces again.
- Booking confirmation tokens expire after 15 minutes.

The current frontend stores pending booking information in browser memory. Refreshing the page during an unfinished booking can interrupt confirmation recovery.

## 12. Testing

The following backend tests have been performed:

- Retrieving all 10 lessons.
- Retrieving teacher information.
- Searching lessons using Express.
- Retrieving enrolment counts.
- Creating single-lesson bookings.
- Creating multiple-lesson bookings.
- Updating available spaces.
- Rejecting overbooking.
- Rejecting invalid confirmation tokens.
- Preventing double deductions.
- Rejecting unauthorized administrator updates.
- Accepting authorized administrator updates.
- Connecting the backend to MongoDB Atlas.
- Deploying the backend on Render.

Booking and administrator tests were performed against the separate test database.

The production backend was verified using read-only API requests.

## 13. Postman Collection

The Postman collection is stored in:

`postman/Learnhub_Postman_collection.json`

It is used to test backend endpoints.

The collection must use the current Render URL and include the updated booking and enrolment endpoints.

Private administrator keys must not be included in the exported collection.

## 14. Coursework Information

**Module:** CST3144 — Full Stack Development

**Academic Year:** 2026–2027

**Project:** After-School Activities

**Application Name:** LearnHub

**Student Number:** M01013276

**Backend Framework:** Express.js

**Runtime:** Node.js

**Database:** MongoDB Atlas

**Backend Hosting:** Render

**Frontend Hosting:** GitHub Pages