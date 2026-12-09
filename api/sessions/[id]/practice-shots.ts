import { rangeShotSchema, shortGameShotSchema } from '../../../src/lib/schemas/practice'
import { withAuth } from '../../../src/server/middleware/auth'
import { UUID_RE } from '../../../src/server/services/courseService'
import { addRangeShot, addShortGameShot, deletePracticeShot, loadPracticeShots } from '../../../src/server/services/practiceService'
import { loadOwnedSession, param } from '../../../src/server/services/shotService'

/** Shots of a range or short-game session: GET lists, POST adds one, DELETE ?shotId= removes one. */
export default withAuth(async (req, res) => {
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  if (session.type === 'round') return res.status(400).json({ error: 'Rounds use hole shots', code: 'VALIDATION_ERROR' })

  if (req.method === 'GET') return res.status(200).json({ shots: await loadPracticeShots(userId, session.id) })

  if (req.method === 'POST') {
    const schema = session.type === 'range' ? rangeShotSchema : shortGameShotSchema
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid shot', code: 'VALIDATION_ERROR' })
    const id =
      session.type === 'range'
        ? await addRangeShot(userId, session.id, parsed.data as Parameters<typeof addRangeShot>[2])
        : await addShortGameShot(userId, session.id, parsed.data as Parameters<typeof addShortGameShot>[2])
    return res.status(201).json({ id })
  }

  if (req.method === 'DELETE') {
    const shotId = param(req.query.shotId)
    if (!UUID_RE.test(shotId) || !(await deletePracticeShot(userId, session.id, shotId))) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
    return res.status(200).json({ success: true })
  }
  return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
})
