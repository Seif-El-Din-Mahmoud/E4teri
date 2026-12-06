require("dotenv").config();
const fs = require("fs");

//looping and assigning env to podman secrets
//podman secrets are mounted as files. For each NAME_FILE variable, load the file's content into process.env.NAME.
for (const key of ["DB_PASSWORD", "JWT_SECRET"]) {
    const file = process.env[`${key}_FILE`];
    if (file) process.env[key] = fs.readFileSync(file, "utf8").trim();
}
const express = require("express");
const cors = require("cors");
const path = require('path');
const logger = require("./config/logger");
const sequelize = require("./config/database");

const userRoutes = require("./routes/user_routes");
const orderRoutes = require("./routes/order_routes");
const courierRoutes = require("./routes/courier_routes");
const adminRoutes = require("./routes/admin_routes");

const app = express();
const PORT = process.env.PORT;

app.use(cors());
app.use(express.json());



app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

async function start() {
    for (let attempt = 1; attempt <= 10; attempt++) {
        try {
            await sequelize.sync();
            logger.info('OK Database synced');
            app.listen(PORT, () => logger.info(`OK Server running on port ${PORT}`));
            return;
        } catch (err) {
            logger.error(`❌ DB not ready (attempt ${attempt}/10): ${err.message}`);
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
    process.exit(1);
}
start();

app.use("/api/user", userRoutes);
app.use("/api/order", courierRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/admin", adminRoutes);

app.use((error, req, res, next) => {
    if (error.name === "ValidationError") {
        error.statusMessage = "Error";
        error.statusCode = 400;
        error.message = "Invalid email format";
    }

    if (res.headersSent) {
        if (req.headers.accept === "text/event-stream") {
            res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
            return res.end();
        }
        return res.end();
    }

    res.status(error.statusCode || 400).json({
        status: error.statusMessage || "Error",
        data: { message: error.message }
    });
});
