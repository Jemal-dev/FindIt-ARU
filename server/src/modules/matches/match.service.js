import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'

const stopWords = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'with', 'to', 'for', 'my', 'item', 'lost', 'found'])

function tokens(value) {
  return new Set(String(value ?? '').toLocaleLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(/\s+/).filter((word) => word.length > 1 && !stopWords.has(word)))
}

export function matchScore(left, right) {
  let score = 0
  if (String(left.category_id) === String(right.category_id)) score += 20
  if (String(left.location_name).toLocaleLowerCase() === String(right.location_name).toLocaleLowerCase()) score += 15
  const days = Math.abs((new Date(`${left.event_date}T00:00:00Z`) - new Date(`${right.event_date}T00:00:00Z`)) / 86_400_000)
  if (days <= 7) score += 15
  else if (days <= 30) score += 8
  else if (days <= 90) score += 3
  const leftTokens = tokens(`${left.title} ${left.keywords} ${left.description}`)
  const rightTokens = tokens(`${right.title} ${right.keywords} ${right.description}`)
  const overlap = [...leftTokens].filter((word) => rightTokens.has(word)).length
  const denominator = Math.max(1, Math.min(leftTokens.size, rightTokens.size))
  score += Math.round(50 * Math.min(1, overlap / denominator))
  return Math.min(100, score)
}

async function notify(connection, userId, eventType, title, message, relatedItemId, relatedMatchId) {
  await connection.execute(
    `INSERT INTO notifications (user_id, event_type, title, message, related_item_id, related_match_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, eventType, title, message, relatedItemId, relatedMatchId],
  )
}

export async function refreshItemMatches(itemId) {
  const [targets] = await database.execute(
    `SELECT i.id, i.reporter_id, i.report_type, i.title, i.description, i.keywords, i.category_id,
            DATE_FORMAT(i.event_date, '%Y-%m-%d') AS event_date, i.status, i.review_status, l.name AS location_name
     FROM items i INNER JOIN locations l ON l.id = i.location_id WHERE i.id = ? LIMIT 1`,
    [itemId],
  )
  const target = targets[0]
  if (!target) return
  if (target.status !== 'open' || target.review_status !== 'approved') {
    await database.execute("DELETE FROM matches WHERE (lost_item_id = ? OR found_item_id = ?) AND status = 'suggested'", [itemId, itemId])
    return
  }
  const oppositeType = target.report_type === 'lost' ? 'found' : 'lost'
  const [candidates] = await database.execute(
    `SELECT i.id, i.reporter_id, i.report_type, i.title, i.description, i.keywords, i.category_id,
            DATE_FORMAT(i.event_date, '%Y-%m-%d') AS event_date, i.status, i.review_status, l.name AS location_name
     FROM items i INNER JOIN locations l ON l.id = i.location_id
     WHERE i.report_type = ? AND i.status = 'open' AND i.review_status = 'approved' AND i.id <> ? AND i.reporter_id <> ?
     ORDER BY i.created_at DESC LIMIT 300`,
    [oppositeType, itemId, target.reporter_id],
  )
  const connection = await database.getConnection()
  try {
    const [existingRows] = await connection.execute(
      "SELECT id, lost_item_id, found_item_id FROM matches WHERE (lost_item_id = ? OR found_item_id = ?) AND status = 'suggested'",
      [itemId, itemId],
    )
    const consideredPairs = new Set()
    for (const candidate of candidates) {
      const lostId = target.report_type === 'lost' ? target.id : candidate.id
      const foundId = target.report_type === 'found' ? target.id : candidate.id
      const pairKey = `${lostId}:${foundId}`
      const score = matchScore(target, candidate)
      if (score < 35) continue
      consideredPairs.add(pairKey)
      const [existing] = await connection.execute('SELECT id FROM matches WHERE lost_item_id = ? AND found_item_id = ? LIMIT 1', [lostId, foundId])
      const [result] = await connection.execute(
        'INSERT IGNORE INTO matches (lost_item_id, found_item_id, score) VALUES (?, ?, ?)',
        [lostId, foundId, score],
      )
      if (existing[0] || result.affectedRows === 0) {
        await connection.execute("UPDATE matches SET score = ? WHERE lost_item_id = ? AND found_item_id = ? AND status = 'suggested'", [score, lostId, foundId])
        continue
      }
      const matchId = result.insertId
      const targetItem = target.report_type === 'lost' ? target : candidate
      const otherItem = target.report_type === 'lost' ? candidate : target
      const message = `A possible ${targetItem.title} / ${otherItem.title} match scored ${score}%. Review the report details.`
      await notify(connection, target.reporter_id, 'match_suggested', 'A possible item match was found', message, target.id, matchId)
      await notify(connection, candidate.reporter_id, 'match_suggested', 'A possible item match was found', message, candidate.id, matchId)
    }
    for (const stale of existingRows) {
      const key = `${stale.lost_item_id}:${stale.found_item_id}`
      if (!consideredPairs.has(key)) await connection.execute("DELETE FROM matches WHERE id = ? AND status = 'suggested'", [stale.id])
    }
  } finally { connection.release() }
}

export async function listUserMatches(userId) {
  const [rows] = await database.execute(
    `SELECT m.id AS match_id, m.score, m.status AS match_status, m.created_at AS matched_at,
            l.id AS lost_id, l.reporter_id AS lost_reporter_id, l.title AS lost_title, l.description AS lost_description,
            l.keywords AS lost_keywords, l.event_date AS lost_date, l.status AS lost_status,
            lc.name AS lost_category, ll.name AS lost_location,
            f.id AS found_id, f.reporter_id AS found_reporter_id, f.title AS found_title, f.description AS found_description,
            f.keywords AS found_keywords, f.event_date AS found_date, f.status AS found_status,
            fc.name AS found_category, fl.name AS found_location
     FROM matches m
     INNER JOIN items l ON l.id = m.lost_item_id
     INNER JOIN items f ON f.id = m.found_item_id
     INNER JOIN categories lc ON lc.id = l.category_id
     INNER JOIN locations ll ON ll.id = l.location_id
     INNER JOIN categories fc ON fc.id = f.category_id
     INNER JOIN locations fl ON fl.id = f.location_id
     WHERE (l.reporter_id = ? OR f.reporter_id = ?) AND m.status <> 'rejected'
     ORDER BY m.score DESC, m.created_at DESC LIMIT 100`,
    [userId, userId],
  )
  return rows.map((row) => ({
    id: String(row.match_id), score: Number(row.score), status: row.match_status, createdAt: row.matched_at,
    lost: { id: String(row.lost_id), title: row.lost_title, description: row.lost_description, keywords: row.lost_keywords, eventDate: row.lost_date, status: row.lost_status, category: row.lost_category, location: row.lost_location, isMine: String(row.lost_reporter_id) === String(userId) },
    found: { id: String(row.found_id), title: row.found_title, description: row.found_description, keywords: row.found_keywords, eventDate: row.found_date, status: row.found_status, category: row.found_category, location: row.found_location, isMine: String(row.found_reporter_id) === String(userId) },
  }))
}

export async function respondToMatch(userId, matchId, decision) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute(
      `SELECT m.id, m.status, l.reporter_id AS lost_reporter_id, l.title AS lost_title, l.id AS lost_item_id,
              f.reporter_id AS found_reporter_id, f.title AS found_title, f.id AS found_item_id
       FROM matches m INNER JOIN items l ON l.id = m.lost_item_id INNER JOIN items f ON f.id = m.found_item_id
       WHERE m.id = ? FOR UPDATE`, [matchId],
    )
    const match = rows[0]
    if (!match) throw new AppError(404, 'Suggested match was not found.')
    const isLostOwner = String(match.lost_reporter_id) === String(userId)
    const isFoundOwner = String(match.found_reporter_id) === String(userId)
    if (!isLostOwner && !isFoundOwner) throw new AppError(403, 'Only a report owner can respond to this suggestion.')
    if (match.status !== 'suggested') throw new AppError(409, 'This match already has a response.')
    await connection.execute('UPDATE matches SET status = ? WHERE id = ?', [decision, matchId])
    const otherUserId = isLostOwner ? match.found_reporter_id : match.lost_reporter_id
    const ownTitle = isLostOwner ? match.lost_title : match.found_title
    const otherTitle = isLostOwner ? match.found_title : match.lost_title
    await notify(connection, otherUserId, 'match_response', 'A possible match received a response', `The owner of “${ownTitle}” ${decision} the suggested match with “${otherTitle}”.`, isLostOwner ? match.found_item_id : match.lost_item_id, matchId)
    await connection.commit()
    return { id: String(matchId), status: decision }
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
}

export function validateMatchId(value) {
  if (!/^\d{1,18}$/.test(value ?? '') || BigInt(value || '0') < 1n) throw new AppError(400, 'Match ID must be a positive integer.')
  return value
}

export function validateMatchDecision(body) {
  if (!body || Array.isArray(body) || !['accepted', 'rejected'].includes(body.decision)) throw new AppError(400, 'Choose whether to accept or reject the suggested match.', { decision: 'Choose accept or reject.' })
  return body.decision
}
