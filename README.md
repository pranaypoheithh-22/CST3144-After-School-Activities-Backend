
# LearnHub - Backend API

## CST3144 Full Stack Web Development Coursework

LearnHub is an after-school activities booking application.

This repository contains the Express.js backend, which connects the Vue.js frontend to MongoDB Atlas.

## Live Application

Frontend:
https://pranaypoheithh-22.github.io/CST3144-After-School-Activities-Frontend/

Backend:
https://cst3144-after-school-activities-backend.onrender.com

## Technologies Used

- Node.js
- Express.js
- MongoDB Atlas
- MongoDB Node.js Driver
- CORS
- dotenv
- Git and GitHub
- Render
- Postman

## Backend Features

The backend provides:

- Lesson data retrieval
- Booking creation
- Booking validation
- Automatic lesson availability updates
- Overbooking prevention
- MongoDB transactions
- Administrator-only lesson updates
- Teacher information management
- Static lesson images
- Request logging
- JSON error responses

## Database

Database name: CST3144

### Collections

**lessons**

Stores information about after-school activities.

Each lesson contains:

- id
- subject
- teacher
- location
- price
- spaces
- icon

**orders**

Stores customer bookings.

Each order contains:

- Customer name
- Phone number
- Selected lesson IDs
- Total price
- Booking date

## Available Lessons

The application contains 10 lessons:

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

Lessons have a maximum of 10 available spaces.

Available spaces decrease when customers complete bookings.

## API Endpoints

### GET /

Checks whether the backend API is running.

Example response:

{
  "message": "CST3144 Backend API is running"
}

### GET /lessons

Retrieves all lessons from MongoDB.

Results are sorted by lesson ID.

### POST /orders

Creates a customer booking.

Example request:

{
  "name": "Test Student",
  "phone": "12345678",
  "lessonIds": [1003]
}

The backend:

1. Validates the customer's information.
2. Checks that selected lessons exist.
3. Calculates the total price.
4. Checks available spaces.
5. Reduces lesson availability.
6. Saves the booking in MongoDB.
7. Returns a booking confirmation.

MongoDB transactions help ensure that booking creation and availability updates succeed together.

### PUT /lessons/:id

Updates an existing lesson.

This endpoint requires administrator authentication.

Example URL:

PUT /lessons/1003

Example request:

{
  "teacher": "Aisha Khan",
  "subject": "Science",
  "location": "Rose Hill",
  "price": 450,
  "spaces": 10,
  "icon": "fa fa-flask"
}

The endpoint also supports increasing or decreasing available spaces.

Example:

{
  "change": -1
}

Or:

{
  "change": 1
}

Available spaces must remain between 0 and 10.

### GET /images/:filename

Retrieves lesson images from the backend.

Example:

GET /images/1003.jpg

Images are stored in the public/images folder.

Missing images return a 404 response.

## Administrator Authentication

Lesson updates are protected using an administrator API key.

Protected requests must contain:

Header name: x-admin-key

The value must match the ADMIN_API_KEY environment variable.

The actual key must never be committed to GitHub.

## Environment Variables

The backend uses a local .env file.

Required variables:

MONGODB_URI
DB_NAME
ADMIN_API_KEY

The PORT variable is optional. The application defaults to port 3000 when PORT is not specified.

The .env file must remain private and must not be included in GitHub or the coursework submission.

## Running the Backend Locally

1. Clone or download the backend repository.

2. Open the backend project in Visual Studio Code.

3. Install dependencies:

   npm install

4. Configure the required environment variables in a local .env file.

5. Start the backend:

   npm start

6. Open:

   http://localhost:3000

7. To retrieve lessons, open:

   http://localhost:3000/lessons

## Project Structure

cst3144-backend/
|
|-- public/
|   |-- images/
|       |-- 1001.jpg
|       |-- ...
|       |-- 1010.jpg
|
|-- postman/
|   |-- LearnHub_Postman_Collection.json
|
|-- server.js
|-- Teachers.js
|-- seedLessons.js
|-- package.json
|-- package-lock.json
|-- .gitignore
|-- README.md

Note: The Postman collection filename may differ depending on the exported file.

## Postman API Testing

The backend was tested using Postman.

Tests include:

- Retrieve all lessons
- Check backend status
- Create a valid booking
- Reject invalid bookings
- Prevent overbooking
- Update lesson availability
- Reject unauthorized lesson updates
- Retrieve lesson images
- Handle missing images
- Update teacher information

The Postman collection can be imported to reproduce these tests.

Administrator keys should be provided through local Postman variables, not stored in exported collections.

## Deployment

The backend is deployed on Render.

Render runs the Express.js application and connects to MongoDB Atlas through environment variables.

The frontend is hosted separately on GitHub Pages.

## Frontend and Backend Communication

The Vue.js frontend sends HTTP requests to the backend using fetch().

The backend retrieves information from MongoDB Atlas and returns JSON responses.

When a customer books a lesson, the backend saves the order and updates available spaces.

## Security

- MongoDB credentials are stored in environment variables.
- Administrator-only routes require API key authentication.
- Booking data is validated.
- Overbooking is prevented.
- Sensitive credentials are excluded from the repository.

## Coursework Information

Module: CST3144

Project: After-School Activities

Application Name: LearnHub
