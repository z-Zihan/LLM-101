export const base = process.env.SITE_BASE || '/'
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base))
  throw Error('SITE_BASE 必须是 / 或 /llm-101/ 这样的目录路径')
export const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : ''
if (origin && !/^https?:/.test(origin)) throw Error('SITE_URL 应为 http(s) 站点地址')
