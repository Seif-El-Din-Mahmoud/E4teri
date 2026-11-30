const winston = require('winston');
const { format, transports, createLogger } = winston;

const customLevels = {
    levels: {
        error: 0,
        warn: 1,
        info: 2,
        http: 3,
        db: 4,
        debug: 5
    },
    colors: {
        error: 'red',
        warn: 'yellow',
        info: 'green',
        http: 'cyan',
        db: 'blue',
        debug: 'gray'
    }
};

winston.addColors(customLevels.colors);

const logger = createLogger({
    levels: customLevels.levels,
    level: 'debug',
    format: format.combine(
        format.colorize({ all: true }),
        format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.printf(({ timestamp, level, message }) => {
            return `${timestamp} [${level}]: ${message}`;
        })
    ),
    transports: [
        new transports.Console(),
        new transports.File({ filename: 'logs/app.log' })
    ]
});

logger.dbLog = (query) => {
    logger.log('db', `${query}`);
};


module.exports = logger;