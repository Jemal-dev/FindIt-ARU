import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'

export function validateClaimInput(body) {
  const fields = {}
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError(400, 'Provide ownership claim details.')
  for (const key of Object.keys(body)) if (!['message', 'contactInfo'].includes(key)) fields[key] = 'This field is not accepted.'
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const contactInfo = typeof body.contactInfo === 'string' ? body.contactInfo.trim() : ''
  if (message.length < 10 || message.length > 1200 || /[\u0000\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)) fields.message = 'Explain how you can identify the item in 10 to 1,200 characters.'
  if (contactInfo.length < 3 || contactInfo.length > 254 || /[\u0000-\u001f\u007f]/.test(contactInfo)) fields.contactInfo = 'Enter a contact method between 3 and 254 characters.'
  if (Object.keys(fields).length) throw new AppError(400, 'Please correct the highlighted fields.', fields)
  return { message, contactInfo }
}

export function validateClaimId(value) {
  if (!/^\d{1,18}$/.test(value ?? '') || BigInt(value || '0') < 1n) throw new AppError(400, 'Claim ID must be a positive integer.')
  return value
}

export function validateClaimDecision(body) {
  if (!body || Array.isArray(body) || !['approved', 'rejected'].includes(body.decision)) throw new AppError(400, 'Choose whether to approve or reject the claim.', { decision: 'Choose approve or reject.' })
  return body.decision
}

export function validateClaimListQuery(query) {
  const status = query.status ?? ''
  if (status && !['pending', 'approved', 'rejected', 'cancelled'].includes(status)) throw new AppError(400, 'Choose a valid claim status.', { status: 'Choose a valid claim status.' })
  return { status }
}

export async function createClaim(claimantId, itemId, input) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [items] = await connection.execute('SELECT id, reporter_id, report_type, title, status, review_status FROM items WHERE id = ? FOR UPDATE', [itemId])
    const item = items[0]
    if (!item) throw new AppError(404, 'Item report was not found.')
    if (item.report_type !== 'found') throw new AppError(400, 'Ownership claims can be submitted for found item reports.')
    if (item.review_status !== 'approved') throw new AppError(409, 'This found item has not been approved for claims yet.')
    if (String(item.reporter_id) === String(claimantId)) throw new AppError(403, 'You cannot claim an item report that you submitted.')
    if (item.status !== 'open') throw new AppError(409, 'This found item is no longer accepting claims.')
    const [pending] = await connection.execute('SELECT id FROM claims WHERE item_id = ? AND claimant_id = ? AND status = \'pending\' LIMIT 1', [itemId, claimantId])
    if (pending.length) throw new AppError(409, 'You already have a pending claim for this found item.')
    const [result] = await connection.execute('INSERT INTO claims (item_id, claimant_id, message, contact_info) VALUES (?, ?, ?, ?)', [itemId, claimantId, input.message, input.contactInfo])
    await connection.execute(
      `INSERT INTO notifications (user_id, event_type, title, message, related_item_id, related_claim_id)
       VALUES (?, 'claim_received', 'A new ownership claim was submitted', ?, ?, ?)`,
      [item.reporter_id, `Someone submitted an ownership claim for “${item.title}”. Review the details in your received claims.`, item.id, result.insertId],
    )
    await connection.commit()
    return getClaimForUser(claimantId, String(result.insertId), 'mine')
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
}

const claimSelect = `SELECT c.id, c.item_id, c.claimant_id, c.message, c.contact_info, c.status, c.created_at, c.reviewed_at,
  i.reporter_id AS owner_id, i.report_type, i.title AS item_title, i.status AS item_status,
  claimant.full_name AS claimant_name, claimant.email AS claimant_email,
  owner.full_name AS owner_name
  FROM claims c INNER JOIN items i ON i.id = c.item_id
  INNER JOIN users claimant ON claimant.id = c.claimant_id
  INNER JOIN users owner ON owner.id = i.reporter_id`

function presentClaim(row) {
  return {
    id: String(row.id), status: row.status, message: row.message, contactInfo: row.contact_info,
    createdAt: row.created_at, reviewedAt: row.reviewed_at,
    item: { id: String(row.item_id), title: row.item_title, reportType: row.report_type, status: row.item_status },
    claimant: { id: String(row.claimant_id), fullName: row.claimant_name, email: row.claimant_email },
    owner: { id: String(row.owner_id), fullName: row.owner_name },
  }
}

async function getClaimForUser(userId, claimId, scope) {
  const ownership = scope === 'mine' ? 'c.claimant_id = ?' : 'i.reporter_id = ?'
  const [rows] = await database.execute(`${claimSelect} WHERE c.id = ? AND ${ownership} LIMIT 1`, [claimId, userId])
  return rows[0] ? presentClaim(rows[0]) : null
}

export async function listClaims(user, scope, status = '') {
  let condition
  const values = []
  if (scope === 'mine') { condition = 'c.claimant_id = ?'; values.push(user.id) }
  else if (scope === 'received') { condition = 'i.reporter_id = ?'; values.push(user.id) }
  else if (user.role === 'admin') condition = '1 = 1'
  else throw new AppError(403, 'Administrator access is required.')
  if (status) { condition += ' AND c.status = ?'; values.push(status) }
  const [rows] = await database.execute(`${claimSelect} WHERE ${condition} ORDER BY c.created_at DESC, c.id DESC LIMIT 200`, values)
  return rows.map(presentClaim)
}

export async function cancelClaim(userId, claimId) {
  const [result] = await database.execute("UPDATE claims SET status = 'cancelled' WHERE id = ? AND claimant_id = ? AND status = 'pending'", [claimId, userId])
  if (!result.affectedRows) throw new AppError(409, 'This pending claim could not be cancelled.')
  return getClaimForUser(userId, claimId, 'mine')
}

export async function reviewClaim(user, claimId, decision) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute(
      `SELECT c.id, c.claimant_id, c.status, i.id AS item_id, i.reporter_id AS owner_id, i.title, i.status AS item_status
       FROM claims c INNER JOIN items i ON i.id = c.item_id WHERE c.id = ? FOR UPDATE`, [claimId],
    )
    const claim = rows[0]
    if (!claim) throw new AppError(404, 'Ownership claim was not found.')
    if (user.role !== 'admin' && String(claim.owner_id) !== String(user.id)) throw new AppError(403, 'Only the found item reporter can review this claim.')
    if (claim.status !== 'pending') throw new AppError(409, 'This claim has already been reviewed or cancelled.')
    if (claim.item_status !== 'open') throw new AppError(409, 'This found item is no longer available for claims.')
    await connection.execute('UPDATE claims SET status = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP() WHERE id = ?', [decision, user.id, claimId])
    if (decision === 'approved') {
      await connection.execute("UPDATE items SET status = 'resolved' WHERE id = ? AND status = 'open'", [claim.item_id])
      const [others] = await connection.execute("SELECT id, claimant_id FROM claims WHERE item_id = ? AND id <> ? AND status = 'pending'", [claim.item_id, claimId])
      for (const other of others) {
        await connection.execute("UPDATE claims SET status = 'rejected', reviewed_by = ?, reviewed_at = UTC_TIMESTAMP() WHERE id = ?", [user.id, other.id])
        await connection.execute(
          `INSERT INTO notifications (user_id, event_type, title, message, related_item_id, related_claim_id)
           VALUES (?, 'claim_reviewed', 'An item was returned to its owner', ?, ?, ?)`,
          [other.claimant_id, `The item “${claim.title}” was matched with its owner and is no longer available.`, claim.item_id, other.id],
        )
      }
    }
    await connection.execute(
      `INSERT INTO notifications (user_id, event_type, title, message, related_item_id, related_claim_id)
       VALUES (?, 'claim_reviewed', ?, ?, ?, ?)`,
      [claim.claimant_id, decision === 'approved' ? 'Your ownership claim was approved' : 'Your ownership claim was declined', `The claim for “${claim.title}” was ${decision}.`, claim.item_id, claimId],
    )
    await connection.commit()
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
  const [result] = await database.execute(`${claimSelect} WHERE c.id = ? LIMIT 1`, [claimId])
  return result[0] ? presentClaim(result[0]) : null
}
