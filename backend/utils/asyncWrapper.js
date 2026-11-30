const asyncWrapper = (fn) => {
    return async (req, res, next) => {
        try {
            await fn(req, res, next);
        } catch (error) {
            const isSSE = res.headersSent && req.headers.accept === "text/event-stream";

            if (isSSE) {
                res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
                return res.end();
            }

            next(error);
        }
    };
};

module.exports = { asyncWrapper };