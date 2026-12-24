import convict, { type Schema } from 'convict';
import validatorFormats from 'convict-format-with-validator';
import dotenv from 'dotenv';
import { injectable } from 'inversify';
import type { Config } from './config.interface.js';
import { mongoSchema, portFormat, restSchema, type MongoSchema, type RestSchema } from './rest.schema.js';

function readConfig<Settings>(schema: Schema<Settings>): Settings {
  const result = dotenv.config({ quiet: true });

  if (result.error && (!('code' in result.error) || result.error.code !== 'ENOENT')) {
    throw new Error('Не удалось прочитать файл .env');
  }

  convict.addFormats(validatorFormats);
  convict.addFormat(portFormat);
  const config = convict<Settings>(schema);
  config.validate({ allowed: 'strict' });
  return config.getProperties();
}

export function readMongoConfig(): MongoSchema {
  return readConfig<MongoSchema>(mongoSchema);
}

@injectable()
export class RestConfig implements Config {
  private readonly config = readConfig(restSchema);

  public get<Key extends keyof RestSchema>(key: Key): RestSchema[Key] {
    return this.config[key];
  }
}
