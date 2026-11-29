import { createEgressProxy } from '../lib/egress-proxy.ts'

const port = Number(process.env.EGRESS_PORT ?? 3334)
const host = process.env.EGRESS_HOST ?? '127.0.0.1'
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid EGRESS_PORT')
const proxy = createEgressProxy()
proxy.listen(port, host, () => console.log(`Legibly egress gateway listening on ${host}:${port}`))
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    proxy.close()
    proxy.closeAllConnections()
    // CONNECT sockets are not included in closeAllConnections.
    setTimeout(() => process.exit(0), 1000).unref()
  })
}
