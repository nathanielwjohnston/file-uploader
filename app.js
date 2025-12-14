import "dotenv/config";

import express from "express";
const app = express();

import session from "express-session";
import passport from "passport";

import { PrismaClient } from "./lib/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });
import { PrismaSessionStore } from "@quixo3/prisma-session-store";
import "./config/passport.js";
import router from "./routes/router.js";

import path from "path";

import { fileURLToPath } from "url";
import { dirname } from "path";

import { v2 as cloudinary } from "cloudinary";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

app.use(express.static("public"));
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));

const sessionStore = new PrismaSessionStore(prisma, {
  checkPeriod: 2 * 60 * 1000, // 2 minutes
  dbRecordIdIsSessionId: true,
  dbRecordIdFunction: undefined,
});

app.use(
  session({
    secret: process.env.SECRET,
    resave: false,
    saveUninitialized: true,
    store: sessionStore,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Default locals
app.use((req, res, next) => {
  // For future projects, need to think about
  // using the term 'values' or just setting locals
  // itself to {}. It is hard to stay consistent
  // when using 'values'

  // I think I really did this because initially I wanted
  // to use locals.values when setting values of inputs in the ejs
  // but it seems unnecessary, but check this

  res.locals.values = {};
  next();
});

app.use("/", router);

const port = process.env.PORT || 8080;

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Listening on port ${port}`);
});
