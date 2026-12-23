import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(process.env.DSH_INSTALL_DIR ? join(process.env.DSH_INSTALL_DIR, 'package.json') : process.argv[1])
export const z = require('@deepseek-ai/schemastery')
