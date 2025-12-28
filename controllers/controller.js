import { PrismaClient } from "../lib/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

import passport from "passport";
import { generateHash } from "../lib/passwordUtils.js";
import { body, validationResult } from "express-validator";

import { v2 as cloudinary } from "cloudinary";

import crypto from "crypto";

// TODO: catch all for urls not set up e.g. folder/"an id
// that isn't actually set or is now deleted"

const emptyErr = "must not be empty";
const alphaErr = "must only contain letters";
const alphanumErr = "must only contain letters and numbers";
const lengthErr = "must be between 1 and 20 characters";
const pwLengthErr = "must be between 8 and 20 characters";

export async function homeGet(req, res) {
  if (req.user) {
    const { hash, ...user } = req.user;
    res.locals.user = user;
  }

  res.render("template", {
    page: "welcome",
    title: "Welcome",
  });
}

export async function registerGet(req, res) {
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
    .withMessage("Passwords must match"),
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

    // For future ref, the files don't show up
    // on the folder in prisma studio because
    // they aren't supposed to. It is a foreign key
    // and so is not actually on the table, the
    // folder is saved as a reference on a file.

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

export async function uploadGet(req, res, next) {
  const userId = req.user.id;
  try {
    const folders = await prisma.folder.findMany({
      where: {
        userId: parseInt(userId),
      },
    });
    res.locals.folders = folders;
  } catch (error) {
    console.log("error: " + error);
  }
  res.render("template", {
    page: "upload",
    title: "Upload",
  });
}

export const validateUpload = [
  body("filename")
    .trim()
    .notEmpty()
    .withMessage(`File name ${emptyErr}`)
    .isAlphanumeric()
    .withMessage(`File name ${alphanumErr}`),
];

export async function uploadPost(req, res, next) {
  const file = req.file;
  const { filename, folder } = req.body;

  let uploadResult;

  try {
    const base64 = Buffer.from(file.buffer).toString("base64");
    let dataURI = "data:" + file.mimetype + ";base64," + base64;
    uploadResult = await cloudinary.uploader.upload(dataURI, {
      resource_type: "auto",
      public_id: filename,
    });
  } catch (error) {
    console.log("error " + error);
  }

  const url = uploadResult.url.replace("/upload", "/upload/fl_attachment");
  let dbFile;

  try {
    dbFile = await prisma.file.create({
      data: {
        name: filename,
        url: url,
        sizeInMb: uploadResult.bytes / 1000000,
        userId: req.user.id,
        folderId: parseInt(folder),
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  res.redirect(`/file/${dbFile.id}`);
}

export async function createFolderGet(req, res, next) {
  res.render("template", {
    page: "createFolder",
    title: "Create Folder",
  });
}

export const validateFolderCreation = [
  body("foldername")
    .trim()
    .notEmpty()
    .withMessage(`Folder name ${emptyErr}`)
    .isLength({ min: 0, max: 20 })
    .withMessage(`Folder name ${lengthErr}`),
];

export async function createFolderPost(req, res, next) {
  const { foldername } = req.body;

  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array();
    console.log(errors);
    res.locals.values = {
      fnameAttempt: foldername,
    };

    return res.status(400).render("template", {
      page: "createFolder",
      title: "Create Folder",
    });
  }

  let folder;

  try {
    folder = await prisma.folder.create({
      data: { name: foldername, userId: req.user.id },
    });
  } catch (error) {
    console.log("error " + error);
  }

  const folderId = folder.id;

  res.redirect(`/folder/${folderId}`);
}
export async function folderGet(req, res, next) {
  const { id } = req.params;
  let folder;

  try {
    folder = await prisma.folder.findUnique({
      where: {
        id: parseInt(id),
      },
      include: {
        files: true,
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  res.locals.folder = folder.name;
  res.locals.id = id;
  res.locals.files = folder.files.map((file) => ({
    id: file.id,
    name: file.name,
  }));

  res.render("template", {
    page: "folder",
    title: folder.name,
  });
}

export async function updateFolderGet(req, res, next) {
  const { id } = req.params;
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

  res.locals.folder = folder.name;
  res.locals.id = id;

  res.render("template", {
    page: "updateFolder",
    title: "Update Folder",
  });
}

export const validateFolderUpdate = [
  body("foldername")
    .trim()
    .notEmpty()
    .withMessage(`Folder name ${emptyErr}`)
    .isLength({ min: 0, max: 20 })
    .withMessage(`Folder name ${lengthErr}`),
];

export async function updateFolderPost(req, res, next) {
  const { foldername } = req.body;
  const { id } = req.params;

  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array();
    console.log(errors);
    res.locals.folder = foldername;

    return res.status(400).render("template", {
      page: "updateFolder",
      title: "Update Folder",
    });
  }

  try {
    await prisma.folder.update({
      where: { id: parseInt(id) },
      data: {
        name: foldername,
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  res.redirect(`/folder/${id}`);
}
export async function deleteFolder(req, res, next) {
  const { id } = req.params;

  await prisma.folder.delete({
    where: {
      id: parseInt(id),
    },
  });

  res.redirect("/");
}

export async function logout(req, res, next) {
  req.logout(function (error) {
    if (error) return next(error);
    res.redirect("/");
  });
}

export async function getFile(req, res, next) {
  const { id } = req.params;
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

  res.locals.file = file;

  res.render("template", {
    page: "file",
    title: file.name,
  });
}

export async function getFolders(req, res, next) {
  const userId = req.user.id;
  try {
    const folders = await prisma.folder.findMany({
      where: {
        userId: parseInt(userId),
      },
    });
    res.locals.folders = folders;
  } catch (error) {
    console.log("error " + error);
  }

  res.render("template", {
    page: "folders",
    title: "Folders",
  });
}

export async function createLinkGet(req, res, next) {
  const userId = req.user.id;
  try {
    const folders = await prisma.folder.findMany({
      where: { userId: parseInt(userId) },
    });
    res.locals.folders = folders;
  } catch (error) {
    console.log("error " + error);
  }

  res.render("template", {
    page: "createLink",
    title: "Create Link",
  });
}

export const validateLinkCreation = [
  body("duration")
    .trim()
    .notEmpty()
    .withMessage(`Duration ${emptyErr}`)
    .isNumeric()
    .withMessage(`Duration must be a number in days`),
];

export async function createLinkPost(req, res, next) {
  const { folder, duration } = req.body;

  const expiry = new Date();
  expiry.setDate(expiry.getDate() + parseInt(duration));

  const link = crypto.randomBytes(32).toString("base64url");

  let share;

  try {
    share = await prisma.share.create({
      data: {
        linkHash: link,
        folderId: parseInt(folder),
        expiry: expiry,
        userId: parseInt(req.user.id),
      },
    });
  } catch (error) {
    console.log("error " + error);
  }

  res.redirect(`/share/${share.linkHash}`);
}

export async function shareLink(req, res, next) {
  const { shareHash } = req.params;

  console.log(shareHash);

  try {
    // Use include to simulate a join
    const shareWithFolder = await prisma.share.findUnique({
      where: {
        linkHash: shareHash,
      },
      include: {
        folder: { include: { files: true } },
      },
    });

    if (shareWithFolder.expiry < new Date()) {
      res.status(410).send("This link has expired");

      return;
    }

    res.locals.folder = shareWithFolder.folder;
  } catch (error) {
    console.log("error " + error);
  }

  res.render("template", {
    page: "sharedFolder",
    title: `Shared Folder - ${res.locals.folder.name}`,
  });
}
