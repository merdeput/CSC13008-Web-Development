# Cohort SSR

A server-rendered React version of the current Cohort student management and team builder app. It is a separate project from both `CSR-student-list` and the older EJS `SSR-student-list` app.

## Requirements

Node.js 20.19+ or 22.12+ and npm.

## Install and run

```sh
npm install
npm run dev
```

Open `http://localhost:3002`. The Express server renders the requested route and initial student records to HTML. React hydrates that markup in the browser. Vite provides the development transform and hot reload.

## Production

```sh
npm install
npm run build
npm start
```

The production build writes browser assets to `dist/client` and the React server renderer to `dist/server`. Set `PORT` to change the default port 3002.

## Features

- Landing page with theme switch and animated hero
- Student search, major filter, sorting, and ten-record pagination
- Add, edit, and delete student records with field validation
- Team builder with major filtering, selection, team size, random or mixed-major generation, reshuffling, locks, swaps, and drag and drop
- Responsive layout and light/dark theme
- JSON API at `/api/students`, with file-backed data in `server/data/students.json`

Team assignments and selection state are kept in the browser session. Student records persist in the JSON file. This example is intended for a single server process.
