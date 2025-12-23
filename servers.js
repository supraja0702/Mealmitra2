// ----------------------
// server.js
// ----------------------
import dotenv from "dotenv";
dotenv.config(); // Always load first!

import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";

// Routes
import authRoutes from "./routes/authRoutes.js";
import listingRoutes from "./routes/listingRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const app = express();
app.use(cors());
app.use(express.json());

// ----------------------
// 1. Create HTTP + Socket.io Server
// ----------------------
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // Replace with frontend URL in production
    methods: ["GET", "POST"],
  },
});

// ----------------------
// 2. Manage Connected Users
// ----------------------
const onlineUsers = new Map();

io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  // Register user with their userId
  socket.on("registerUser", (userId) => {
    onlineUsers.set(userId, socket.id);
    console.log(`📡 User ${userId} registered with socket ${socket.id}`);
  });

  // ----------------------
  // Donation Notification Events
  // ----------------------

  // When a receiver claims a donation
  socket.on("claimDonation", (data) => {
    // data = { donorId, receiverId, donationId }
    const donorSocket = onlineUsers.get(data.donorId);
    if (donorSocket) {
      io.to(donorSocket).emit("newClaim", data);
      console.log(`📨 Claim sent to donor ${data.donorId}`);
    }
  });

  // When donor accepts claim
  socket.on("acceptClaim", (data) => {
    // data = { receiverId, donationId, status: "accepted" }
    const receiverSocket = onlineUsers.get(data.receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit("claimAccepted", data);
      console.log(`✅ Acceptance sent to receiver ${data.receiverId}`);
    }
  });

  // When donor updates delivery/tracking status
  socket.on("updateTracking", (data) => {
    // data = { receiverId, donationId, status: "on the way" }
    const receiverSocket = onlineUsers.get(data.receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit("trackingUpdate", data);
      console.log(`🚚 Tracking update sent to receiver ${data.receiverId}`);
    }
  });

  // When user disconnects
  socket.on("disconnect", () => {
    for (let [key, value] of onlineUsers.entries()) {
      if (value === socket.id) onlineUsers.delete(key);
    }
    console.log("❌ User disconnected:", socket.id);
  });
});

// Export io + onlineUsers for use in controllers
export { io, onlineUsers };

// ----------------------
// 3. Connect MongoDB
// ----------------------
mongoose
  .connect(process.env.DATABASE_URL)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ----------------------
// 4. Define Routes
// ----------------------
app.use("/api/auth", authRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/ai", aiRoutes);

// ----------------------
// 5. Start Server
// ----------------------
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
