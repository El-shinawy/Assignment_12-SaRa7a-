import connectDB from "./DB/connection.js";
import { connectRedis } from "./DB/redis.connection.js";
import { authRouter , userRouter } from "./Modules/index.js";
import { globalErrorHandler , NotFoundException } from "./Utils/response/error.response.js";
import { successResponse } from "./Utils/response/succeess.response.js";
import cors from "cors";
import path from "node:path";

const bootstrap = async ( app , express ) => {

    app.use(express.json(), cors());

    await connectDB();
    await connectRedis();

    app.get("/" , (req, res) => {
        return successResponse({res,  statusCode: 200 ,message: " welcome to Sara7a App"});
    });


    app.use("/uploads", express.static(path.resolve("./src/uploads")));
    app.use("/api/auth", authRouter);
    app.use("/api/user", userRouter);
    app.all("/*dummy", (req, res) => {
        throw NotFoundException({ message: " Not Found this route  check the route" });
        
    });

    app.use(globalErrorHandler);
 
}

export default bootstrap;