import dotenv from "dotenv";
dotenv.config();
import express from "express";
const app = express();
import connectDB from "./config/mongoDb.js";
import User from "./models/user.model.js";
import Post from "./models/post.model.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {authMiddleware, role} from "./middlewares/auth.middleware.js";
import {rateLimit} from "express-rate-limit";
import compression from "compression";
import client from "./config/redis.js";
  
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again after 15 minutes"
});

client.connect().then(() => {
  console.log("Connected to Redis");
}).catch(err => {
  console.error("Error connecting to Redis:", err);
});

app.use(compression());
app.use(limiter);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", authMiddleware, (req, res) => {
  res.status(200).json({ message: "server is running", user: req.user });
});

app.post("/auth/register", async (req, res) => {
  try {
    let salt = await bcrypt.genSalt(10);
    let hashedPassword = await bcrypt.hash(req.body.password, salt);
    let createdUser = await User.create({
      username: req.body.username,
      email: req.body.email,
      password: hashedPassword,
      role: req.body.role || 'user'  // Default role is 'user' if not provided
    });
    res.status(201).json({ message: "User created successfully", user: createdUser });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    let payload = {
      id: user._id,
      email: user.email,
      role: user.role,  
    };
    let token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" });
    res.status(200).json({ message: "Login successful", user, token });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.get("/users", authMiddleware, role(['user', 'admin']) ,async (req, res) => {

  let cached = await client.get("users");
  if (cached) {
    console.log("Cache hit");
    return res.status(200).json({isCached: true, users: JSON.parse(cached)});
  }
  let users = await User.find();

  await client.set("users", JSON.stringify(users), {
    EX: 60, // Cache expires in 60 seconds
    NX: true // Only set the key if it does not already exist
  });
  res.status(200).json({isCached: false, users});
});

app.post("/post", authMiddleware, async (req, res) => {
  try {
    let { title, content } = req.body;
    let isValidUserId = mongoose.isValidObjectId(req.user.id);
    if (!isValidUserId) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    let post = await Post.create({
      user: req.user.id,
      title,
      content,
    });
    res.status(201).json({ message: "Post created successfully", post });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.get("/posts", authMiddleware, async (req, res) => {
  try {
    let isValidUserId = mongoose.isValidObjectId(req.user.id);
    if (!isValidUserId) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    let posts = await Post.find({ user: req.user.id }).populate("user", "-password").select("-content");
    res.status(200).json({ message: "Posts retrieved successfully", posts: posts });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


app.listen(process.env.PORT, () => {
  console.log(`server is running on port ${process.env.PORT}`);
  connectDB();
})
