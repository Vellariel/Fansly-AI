export {}

import type { ApiBridge } from '../../types/api'

declare global {
  interface Window { api: ApiBridge }
}


