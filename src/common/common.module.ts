import { Global, Module } from '@nestjs/common';
import { Clock } from './clock.js';
import { DataStore } from './data-store.js';

/** Global, so every module shares the same single DataStore. */
@Global()
@Module({ providers: [Clock, DataStore], exports: [Clock, DataStore] })
export class CommonModule {}
