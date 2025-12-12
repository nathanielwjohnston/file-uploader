import { Router } from "express";
const router = Router();
import * as controller from "../controllers/controller.js";
const {
  validateRegistration,
  validateLogin,
  validateFolderCreation,
  validateFolderUpdate,
} = controller;
import multer from "multer";
const upload = multer({
  dest: "/home/woodge/repos/the-odin-project/file-uploader/uploads",
});

import { PrismaClient } from "../lib/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const isAuthenticated = (req, res, next) => {
  if (req.isAuthenticated()) {
    next();
  } else {
    res
      .status(401)
      .send("You are not permitted to view this page. Please log in");
  }
};

const isNotAuthenticated = (req, res, next) => {
  if (req.isAuthenticated()) {
    console.log("You are already logged in brev");
    res.redirect("/");
  } else {
    next();
  }
};

const isFolderAuthenticated = async (req, res, next) => {
  const id = parseInt(req.params.id);
  let folder;
  try {
    folder = await prisma.folder.findUnique({
      where: {
        id: parseInt(id),
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  if (folder.userId === req.user.id) {
    next();
  } else {
    res.status(401).send("Only the owner is permitted to view this folder");
  }
};

const isFileAuthenticated = async (req, res, next) => {
  const id = parseInt(req.params.id);
  let file;
  try {
    file = await prisma.file.findUnique({
      where: {
        id: parseInt(id),
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  if (file.userId === req.user.id) {
    next();
  } else {
    res.status(401).send("Only the owner is permitted to view this file");
  }
};

// TODO: should post requests be authenticated as well? Probably I would imagine, check this

router.get("/register", isNotAuthenticated, controller.registerGet);
router.post("/register", validateRegistration, controller.registerPost);

router.get("/login", isNotAuthenticated, controller.loginGet);
router.post("/login", validateLogin, controller.loginPost);

router.get("/logout", isAuthenticated, controller.logout);

router.get("/upload", isAuthenticated, controller.uploadGet);
router.post("/upload", upload.single("uploaded-file"), controller.uploadPost);

router.get("/create-folder", isAuthenticated, controller.createFolderGet);
router.post(
  "/create-folder",
  validateFolderCreation,
  controller.createFolderPost
);

router.get(
  "/folder/:id",
  isAuthenticated,
  isFolderAuthenticated,
  controller.folderGet
);

router.get(
  "/update-folder/:id",
  isAuthenticated,
  isFolderAuthenticated,
  controller.updateFolderGet
);
router.post(
  "/update-folder/:id",
  isAuthenticated,
  isFolderAuthenticated,
  validateFolderUpdate,
  controller.updateFolderPost
);

router.post(
  "/delete-folder/:id",
  isAuthenticated,
  isFolderAuthenticated,
  controller.deleteFolder
);

router.get(
  "/file/:id",
  isAuthenticated,
  isFileAuthenticated,
  controller.getFile
);

export default router;
