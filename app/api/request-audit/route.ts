export async function POST() {
  return Response.json({ error: 'Manual audit requests are no longer offered. Reports are delivered automatically.' }, { status: 410 })
}
