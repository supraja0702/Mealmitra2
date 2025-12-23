// Keep track of donations per donor
let donorStats = {};

// Utility function to get top 10 donors
function getTopDonors() {
  return Object.entries(donorStats)
    .map(([donorId, count]) => ({ donorId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10); // top 10
}

// Donor accepts the order → notify receiver + update leaderboard
app.post("/accept-order", (req, res) => {
  const { orderId } = req.body;
  const order = orders.find((o) => o.id === orderId);
  if (!order) return res.status(404).send("Order not found");

  order.status = "accepted";

  // Increment donor donation count
  donorStats[order.donorId] = (donorStats[order.donorId] || 0) + 1;

  // Emit leaderboard update to all connected clients
  io.emit("leaderboard_update", getTopDonors());

  // Notify receiver
  const receiverSocketId = connectedUsers[order.receiverId];
  if (receiverSocketId) {
    io.to(receiverSocketId).emit("notification", {
      type: "order_accepted",
      message: `✅ Your claim for "${order.title}" has been accepted!`,
      orderId,
    });
  }

  res.send({ success: true });
});

// API to get top 10 donors (optional for initial load)
app.get("/leaderboard", (req, res) => {
  res.send(getTopDonors());
});
