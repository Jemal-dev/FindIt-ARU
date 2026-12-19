import { Router } from 'express'
import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'

export const notificationRouter = Router()
notificationRouter.get('/mine', authenticate, async (request, response, next) => {
  try {
    const [[rows], [counts]] = await Promise.all([
      database.execute(
      `SELECT id, event_type, title, message, related_item_id, related_claim_id, related_match_id, read_at, created_at
       FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`, [request.user.id],
      ),
      database.execute('SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = ? AND read_at IS NULL', [request.user.id]),
    ])
    const notifications = rows.map((row) => ({
      id: String(row.id), eventType: row.event_type, title: row.title, message: row.message,
      relatedItemId: row.related_item_id ? String(row.related_item_id) : null,
      relatedClaimId: row.related_claim_id ? String(row.related_claim_id) : null,
      relatedMatchId: row.related_match_id ? String(row.related_match_id) : null,
      readAt: row.read_at, createdAt: row.created_at,
    }))
    return response.json({ notifications, unreadCount: Number(counts[0]?.unread_count ?? 0) })
  } catch (error) { return next(error) }
})
notificationRouter.patch('/read-all', requireAllowedOrigin, authenticate, async (request, response, next) => {
  try {
    await database.execute('UPDATE notifications SET read_at = UTC_TIMESTAMP() WHERE user_id = ? AND read_at IS NULL', [request.user.id])
    return response.json({ success: true })
  } catch (error) { return next(error) }
})
notificationRouter.patch('/:notificationId/read', requireAllowedOrigin, authenticate, async (request, response, next) => {
  try {
    if (!/^\d{1,18}$/.test(request.params.notificationId ?? '') || BigInt(request.params.notificationId || '0') < 1n) throw new AppError(400, 'Notification ID must be a positive integer.')
    const [result] = await database.execute('UPDATE notifications SET read_at = COALESCE(read_at, UTC_TIMESTAMP()) WHERE id = ? AND user_id = ?', [request.params.notificationId, request.user.id])
    if (!result.affectedRows) throw new AppError(404, 'Notification was not found.')
    return response.json({ success: true })
  } catch (error) { return next(error) }
})
