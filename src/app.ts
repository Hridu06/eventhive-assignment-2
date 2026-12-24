import express, { Request, Response } from "express";
import errorHandler from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";
import eventRoutes from "./modules/event/event.route";
import bookingRoutes from "./modules/booking/booking.route";

const app = express();

app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send("EventHive Server is running");
});

// Application Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

// Unknown route handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global Error Handler
app.use(errorHandler);

export default app;
