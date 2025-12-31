import { Router } from "express";
const router = Router();
import * as controller from "../controllers/controller.js";
const {
  validateRegistration,
  validateLogin,
  validateFolderCreation,
  validateFolderUpdate,
  validateLinkCreation,
} = controller;
import multer from "multer";
const storage = new multer.memoryStorage();
import { fileTypeFromBuffer } from "file-type";
const upload = multer({
  storage,
  limits: { fileSize: 10000000 },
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
    console.log("You are already logged in");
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

  if (folder && folder.userId === req.user.id) {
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

  if (file && file.userId === req.user.id) {
    next();
  } else {
    res.status(401).send("Only the owner is permitted to view this file");
  }
};

const validateFileType = async (req, res, next) => {
  const buffer = req.file.buffer;
  const type = await fileTypeFromBuffer(buffer);
  const allowedTypes = ["image/jpeg", "image/png"];

  if (!type || !allowedTypes.includes(type.mime)) {
    res.status(415).send("The file can only be an image");
  } else {
    next();
  }
};

router.get("/", controller.homeGet);

router.get("/register", isNotAuthenticated, controller.registerGet);
router.post("/register", validateRegistration, controller.registerPost);

router.get("/login", isNotAuthenticated, controller.loginGet);
router.post("/login", validateLogin, controller.loginPost);

router.get("/logout", isAuthenticated, controller.logout);

router.get("/upload", isAuthenticated, controller.uploadGet);
router.post(
  "/upload",
  upload.single("file"),
  validateFileType,
  controller.uploadPost
);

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

router.get("/folders", isAuthenticated, controller.getFolders);

router.get("/share/create-link", isAuthenticated, controller.createLinkGet);
router.post(
  "/share/create-link",
  isAuthenticated,
  validateLinkCreation,
  controller.createLinkPost
);

router.get("/share/:shareHash", controller.shareLink);

export default router;
