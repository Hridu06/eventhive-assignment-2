import express, { Request, Response } from "express";
import errorHandler from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";

const app = express();

app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send("EventHive Server is running");
});

// Application Routes
app.use("/api/auth", authRoutes);

// Global Error Handler
app.use(errorHandler);

export default app;