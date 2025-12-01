import { Router } from "express";
const router = Router();
import * as controller from "../controllers/controller.js";
const { validateRegistration, validateLogin } = controller;
import multer from "multer";
const upload = multer({
  dest: "/home/woodge/repos/the-odin-project/file-uploader/uploads",
});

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
    res.redirect("/");
  } else {
    next();
  }
};

router.get("/register", isNotAuthenticated, controller.registerGet);
router.post("/register", validateRegistration, controller.registerPost);

router.get("/login", isNotAuthenticated, controller.loginGet);
router.post("/login", validateLogin, controller.loginPost);

router.get("/upload", isAuthenticated, controller.uploadGet);
router.post("/upload", upload.single("uploaded-file"), controller.uploadPost);

router.get("/logout", isAuthenticated, controller.logout);

export default router;
