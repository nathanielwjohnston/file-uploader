import { PrismaClient } from "../lib/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

import passport from "passport";
import { generateHash } from "../lib/passwordUtils.js";
import { body, validationResult } from "express-validator";

const emptyErr = "must not be empty";
const alphaErr = "must only contain letters";
const alphanumErr = "must only contain letters and numbers";
const lengthErr = "must be between 1 and 20 characters";
const pwLengthErr = "must be between 8 and 20 characters";

export async function registerGet(req, res) {
  console.log("user" + req.user);
  res.render("template", {
    page: "register",
    title: "Register",
  });
}

export const validateRegistration = [
  body("firstname")
    .trim()
    .notEmpty()
    .withMessage(`First name ${emptyErr}`)
    .isAlpha()
    .withMessage(`First name ${alphaErr}`)
    .isLength({ min: 1, max: 20 })
    .withMessage(`First name ${lengthErr}`),
  body("lastname")
    .trim()
    .notEmpty()
    .withMessage(`Last name ${emptyErr}`)
    .isAlpha()
    .withMessage(`Last name ${alphaErr}`)
    .isLength({ min: 1, max: 20 })
    .withMessage(`Last name ${lengthErr}`),
  body("username")
    .trim()
    .notEmpty()
    .withMessage(`Username ${emptyErr}`)
    .isAlphanumeric()
    .withMessage(`Username ${alphanumErr}`)
    .isLength({ min: 1, max: 20 })
    .withMessage(`Username ${lengthErr}`),
  body("password")
    .trim()
    .notEmpty()
    .withMessage(`Password ${emptyErr}`)
    .isLength({ min: 8, max: 20 })
    .withMessage(`Password ${pwLengthErr}`),
  // Password confirmation should still need to pass these tests
  // before checking against password above
  body("passwordconfirm")
    .trim()
    .notEmpty()
    .withMessage(`Password confirmation ${emptyErr}`)
    .isLength({ min: 8, max: 20 })
    .withMessage(`Password confirmation ${pwLengthErr}`)
    .custom((value, { req }) => {
      return value === req.body.password;
    })
    .withMessage("Passords must match"),
];

export async function registerPost(req, res) {
  const { firstname, lastname, username, password, passwordconfirm } = req.body;

  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array();
    console.log(errors);
    res.locals.values = {
      fnameAttempt: firstname,
      lnameAttempt: lastname,
      unameAttempt: username,
      pwAttempt: password,
      pwcAttempt: passwordconfirm,
    };

    return res.status(400).render("template", {
      page: "register",
      title: "Register",
    });
  }

  const hash = await generateHash(password);
  try {
    const user = await prisma.user.create({
      data: {
        username,
        firstName: firstname,
        lastName: lastname,
        hash,
      },
    });

    // TODO: does it matter if I'm not adding, say, files to the folder, or folders to the user?
    // They don't show up in prisma studio when you don't add them, but
    // maybe it is ok to still do this later I don't know yet

    await prisma.folder.create({
      data: {
        name: "All",
        userId: user.id,
      },
    });
  } catch (error) {
    console.log("error: " + error);
  }

  res.redirect("/");
}

export async function loginGet(req, res) {
  res.render("template", {
    page: "login",
    title: "Login",
  });
}

export const validateLogin = [
  body("username")
    .trim()
    .notEmpty()
    .withMessage(`Username ${emptyErr}`)
    .isAlphanumeric()
    .withMessage(`Username ${alphanumErr}`)
    .isLength({ min: 1, max: 20 })
    .withMessage(`Username ${lengthErr}`),
  body("password")
    .trim()
    .notEmpty()
    .withMessage(`Password ${emptyErr}`)
    .isLength({ min: 8, max: 20 })
    .withMessage(`Password ${pwLengthErr}`),
];

export async function uploadGet(req, res, next) {
  try {
    const folders = await prisma.folder.findMany();
    res.locals.folders = folders;
  } catch (error) {
    console.log("error: " + error);
  }
  res.render("template", {
    page: "upload",
    title: "Upload",
  });
}
export async function uploadPost(req, res, next) {
  res.redirect("/");
}

export async function loginPost(req, res, next) {
  const { username, password } = req.body;

  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array();
    console.log(errors);
    res.locals.values = {
      ...res.locals.values,
      usernameAttempt: username,
      passwordAttempt: password,
    };
    return res.status(400).render("template", {
      page: "login",
      title: "Login",
    });
  }

  passport.authenticate("local", {
    successRedirect: "/",
    failureRedirect: "/login",
  })(req, res, next);
}

export async function logout(req, res, next) {
  req.logout(function (error) {
    if (error) return next(error);
    res.redirect("/");
  });
}
