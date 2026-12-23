import type { Config } from '../libs/config/config.interface.js';

type MongoConnectionOptions = {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
};

export function getMongoURI(options: MongoConnectionOptions): string {
  const { host, port, database, username, password } = options;
  const hostname = host.includes(':') ? `[${host}]` : host;

  return `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${hostname}:${port}/${encodeURIComponent(database)}?authSource=admin`;
}

export function getConfiguredMongoURI(config: Config): string {
  return getMongoURI({
    host: config.get('DB_HOST'),
    port: config.get('DB_PORT'),
    database: config.get('DB_NAME'),
    username: config.get('DB_USER'),
    password: config.get('DB_PASSWORD'),
  });
}
