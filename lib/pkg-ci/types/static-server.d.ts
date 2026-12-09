// Types for src/static-server.mjs.
import type { Server } from 'node:http'
export declare const CONTENT_TYPES: Record<string, string>
export declare function resolveStaticFile(root: string, pathname: string): Promise<string | null>
export declare function createStaticServer(dir: string): Server
