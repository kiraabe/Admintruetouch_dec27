import { readFileSync } from 'fs'
import { join } from 'path'

export const CV_LOGO = readFileSync(join(process.cwd(), 'public/static/logo/true-touch-logo.png'))
