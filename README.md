# SpeakQuick

SpeakQuick is a language learning platform for teachers and students.

The project will include:
- student accounts with levels, homework, lesson balance, materials, and recordings;
- teacher tools for students, homework review, comments, grades, materials, and lesson recordings;
- a React frontend and a Node.js/Express backend connected to MongoDB Atlas.

## Tech Stack

- Frontend: React, Vite, JSX
- Backend: Node.js, Express
- Database: MongoDB Atlas
- Local database viewer: MongoDB Compass
- Future 3D layer: Three.js / React Three Fiber
- Live homework updates: Socket.IO

## Project Structure

```text
frontend/   React application
backend/    Express API
```

## Security

Do not commit real environment files or secrets.

Use `.env.example` files for templates and local `.env` files for real credentials.

## Teacher and Student Workflow

Run `npm run dev` from the project root. Open `/login?role=teacher` and
`/login?role=student` in separate tabs. Sessions are stored per tab, so logging
into one account does not replace the other account's session.

Public registration creates student accounts only. To enable a teacher account
after registration, run from the project root:

```bash
npm run teacher:promote --workspace backend -- --email teacher@example.com
```

In the teacher workspace, add a registered student by email, create homework,
and select that student. The student's workspace updates automatically. The
student submits a text answer; the teacher then selects the assignment, adds
feedback, and chooses a grade.

Each assignment, submission, and review creates an in-app notification and an
email notification for the recipient. Email failures retry up to three times;
homework remains saved even when SMTP is unavailable. The notification panel
shows delivery status. SMTP acceptance does not guarantee inbox delivery.

MongoDB transactions require Atlas or a local replica set. Keep `CLIENT_URL`
pointing at the frontend address used for email links. A localhost link opens
only on the computer running the app.

## Verification

```bash
npm run test --workspace backend
npm run build
```

Backend tests create an isolated MongoDB replica set and simulate email delivery.
They do not use the Atlas database or send real emails. The first test run may
download a MongoDB test binary. Student replies currently support text; file
uploads and recordings are separate future workflows.
