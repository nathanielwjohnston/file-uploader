import { Router } from "express";
const router = Router();
import * as controller from "../controllers/controller.js";
const { validateRegistration, validateLogin } = controller;

router.get("/register", controller.registerGet);
router.post("/register", validateRegistration, controller.registerPost);

router.get("/login", controller.loginGet);
router.post("/login", validateLogin, controller.loginPost);

router.get("/logout", controller.logout);

export default router;
