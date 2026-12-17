import { env } from "./config/env";
import app from "./app";
import { connectDB, initDB } from "./config/db";

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    await initDB();

    app.listen(env.PORT, () => {
      console.log(`EventHive Server is running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();