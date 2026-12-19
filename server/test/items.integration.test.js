import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import { after, before, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = randomBytes(48).toString('hex')

const [{ app }, { database }, { itemImageDirectory }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/database.js'),
  import('../src/modules/items/item.service.js'),
])

let server
let baseUrl
const ownerEmail = `findit-items-${randomUUID()}@example.invalid`
const otherEmail = `findit-items-other-${randomUUID()}@example.invalid`
const testMarker = randomUUID()
const password = 'FindIt-items-integration-password-2026'
const locationsToClean = [`Integration Library ${randomUUID()}`, `Integration Courtyard ${randomUUID()}`]
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64')
let ownerCookie
let otherCookie
let ownerId
let otherId
let lostItem
let foundItem

before(async () => {
  await database.query('SELECT 1')
  server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  const [imageRows] = await database.execute(
    `SELECT im.storage_key FROM item_images im
     INNER JOIN items i ON i.id = im.item_id
     INNER JOIN users u ON u.id = i.reporter_id
     WHERE u.email IN (?, ?)`,
    [ownerEmail, otherEmail],
  )
  await Promise.all(imageRows.map((image) => {
    if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(image.storage_key)) return Promise.resolve()
    return unlink(path.join(itemImageDirectory, image.storage_key)).catch(() => {})
  }))
  await database.execute('DELETE FROM users WHERE email IN (?, ?)', [ownerEmail, otherEmail])
  await database.execute('DELETE FROM locations WHERE name IN (?, ?)', locationsToClean)
  if (server) await new Promise((resolve) => server.close(resolve))
  await database.end()
})

function multipart(fields, images = []) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value))
  for (const image of images) form.append('images', new Blob([image.bytes], { type: image.type }), image.name ?? 'campus-item.jpg')
  return form
}

async function register(email) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Temporary Item Test', email, password, role: 'student' }),
  })
  assert.equal(response.status, 201)
  const result = await response.json()
  return { id: result.user.id, cookie: response.headers.get('set-cookie').split(';')[0] }
}

async function postItem(cookie, fields, images = []) {
  return fetch(`${baseUrl}/api/items`, {
    method: 'POST',
    headers: { cookie },
    body: multipart(fields, images),
  })
}

test('items API creates, searches, edits, protects, serves images, and deletes real reports', async () => {
  const anonymousList = await fetch(`${baseUrl}/api/items`)
  assert.equal(anonymousList.status, 200)
  assert.ok(Array.isArray((await anonymousList.json()).items))
  assert.equal((await fetch(`${baseUrl}/api/items/mine`)).status, 401)
  assert.equal((await fetch(`${baseUrl}/api/items`, { method: 'POST' })).status, 401)

  const account = await register(ownerEmail)
  ownerId = account.id
  ownerCookie = account.cookie
  const other = await register(otherEmail)
  otherId = other.id
  otherCookie = other.cookie
  await database.execute("UPDATE users SET role = 'admin' WHERE id = ?", [otherId])

  const categoryResponse = await fetch(`${baseUrl}/api/items/categories`)
  assert.equal(categoryResponse.status, 200)
  const categories = (await categoryResponse.json()).categories
  const electronics = categories.find((category) => category.slug === 'electronics')
  assert.ok(electronics)

  const today = new Date()
  const eventDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const lostResponse = await postItem(ownerCookie, {
    reportType: 'lost',
    title: `Lost silver calculator ${testMarker}`,
    description: `Silver scientific calculator ${testMarker} with a small blue mark on the back.`,
    keywords: 'silver calculator blue mark',
    categoryId: electronics.id,
    locationName: locationsToClean[0],
    eventDate,
    latitude: '7.950000',
    longitude: '39.120000',
  }, [{ bytes: png, type: 'image/png', name: '../../not-the-stored-name.exe' }])
  assert.equal(lostResponse.status, 201, await lostResponse.clone().text())
  lostItem = (await lostResponse.json()).item
  assert.equal(lostItem.reportType, 'lost')
  assert.equal(lostItem.images.length, 1)
  assert.equal(lostItem.location.name, locationsToClean[0])
  assert.equal(lostItem.keywords, 'silver calculator blue mark')
  assert.equal(lostItem.coordinates.latitude, 7.95)
  assert.equal(lostItem.reviewStatus, 'pending')
  const privatePending = await fetch(`${baseUrl}/api/items/${lostItem.id}`)
  assert.equal(privatePending.status, 404)
  const hiddenPendingPhoto = await fetch(`${baseUrl}${lostItem.images[0].url}`)
  assert.equal(hiddenPendingPhoto.status, 404)
  const ownerPendingPhoto = await fetch(`${baseUrl}${lostItem.images[0].url}`, { headers: { cookie: ownerCookie } })
  assert.equal(ownerPendingPhoto.status, 200)
  const queue = await fetch(`${baseUrl}/api/items/review-queue?reportType=lost`, { headers: { cookie: otherCookie } })
  assert.equal(queue.status, 200)
  assert.ok((await queue.json()).items.some((item) => item.id === lostItem.id && item.reporter.email === ownerEmail))
  const approvedLost = await fetch(`${baseUrl}/api/items/${lostItem.id}/review`, {
    method: 'PATCH', headers: { cookie: otherCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approved' }),
  })
  assert.equal(approvedLost.status, 200)
  lostItem = (await approvedLost.json()).item
  assert.equal(lostItem.reviewStatus, 'approved')
  const approvedQueue = await fetch(`${baseUrl}/api/items/review-queue?reviewStatus=approved&categoryId=${electronics.id}&reportType=lost`, { headers: { cookie: otherCookie } })
  assert.equal(approvedQueue.status, 200)
  assert.ok((await approvedQueue.json()).items.some((item) => item.id === lostItem.id))

  const [storedRows] = await database.execute('SELECT storage_key, mime_type, file_size FROM item_images WHERE id = ?', [lostItem.images[0].id])
  assert.match(storedRows[0].storage_key, /^[0-9a-f-]{36}\.png$/i)
  assert.equal(storedRows[0].mime_type, 'image/png')
  assert.equal(Number(storedRows[0].file_size), png.length)
  assert.equal(storedRows[0].storage_key.includes('not-the-stored-name'), false)

  const foundResponse = await postItem(ownerCookie, {
    reportType: 'found',
    title: `Found canvas tote bag ${testMarker}`,
    description: `A natural canvas tote bag ${testMarker} left beside the courtyard benches.`,
    categoryId: categories.find((category) => category.slug === 'bags').id,
    locationName: locationsToClean[1],
    eventDate,
  })
  assert.equal(foundResponse.status, 201)
  foundItem = (await foundResponse.json()).item
  assert.equal(foundItem.reportType, 'found')
  const approveFound = await fetch(`${baseUrl}/api/items/${foundItem.id}/review`, {
    method: 'PATCH', headers: { cookie: otherCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approved' }),
  })
  assert.equal(approveFound.status, 200)
  foundItem = (await approveFound.json()).item

  const matchedFoundResponse = await postItem(otherCookie, {
    reportType: 'found',
    title: `Silver calculator recovered ${testMarker}`,
    description: `Silver scientific calculator ${testMarker} has the same small blue mark on its back.`,
    keywords: 'silver calculator blue mark',
    categoryId: electronics.id,
    locationName: locationsToClean[0],
    eventDate,
  })
  assert.equal(matchedFoundResponse.status, 201)
  const matchedFound = (await matchedFoundResponse.json()).item
  const approveMatchedFound = await fetch(`${baseUrl}/api/items/${matchedFound.id}/review`, {
    method: 'PATCH', headers: { cookie: otherCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approved' }),
  })
  assert.equal(approveMatchedFound.status, 200)

  const ownerMatches = await fetch(`${baseUrl}/api/matches/mine`, { headers: { cookie: ownerCookie } })
  assert.equal(ownerMatches.status, 200)
  const matches = (await ownerMatches.json()).matches
  assert.equal(matches.length, 1)
  assert.ok(matches[0].score >= 80)
  const matchResponse = await fetch(`${baseUrl}/api/matches/${matches[0].id}`, {
    method: 'PATCH', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'accepted' }),
  })
  assert.equal(matchResponse.status, 200)
  assert.equal((await matchResponse.json()).match.status, 'accepted')
  assert.equal((await fetch(`${baseUrl}/api/matches/${matches[0].id}`, { method: 'PATCH', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'rejected' }) })).status, 409)

  const claimResponse = await fetch(`${baseUrl}/api/items/${matchedFound.id}/claims`, {
    method: 'POST', headers: { cookie: ownerCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'I can identify a scratch next to the clasp.', contactInfo: 'owner@example.invalid' }),
  })
  assert.equal(claimResponse.status, 201)
  const claim = (await claimResponse.json()).claim
  assert.equal(claim.status, 'pending')
  assert.equal((await fetch(`${baseUrl}/api/items/${matchedFound.id}/claims`, { method: 'POST', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ message: 'I can identify a scratch next to the clasp.', contactInfo: 'owner@example.invalid' }) })).status, 409)
  assert.equal((await fetch(`${baseUrl}/api/claims/received`, { headers: { cookie: otherCookie } })).status, 200)
  const forbiddenClaimReview = await fetch(`${baseUrl}/api/claims/${claim.id}/review`, {
    method: 'PATCH', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'rejected' }),
  })
  assert.equal(forbiddenClaimReview.status, 403)
  const claimReview = await fetch(`${baseUrl}/api/claims/${claim.id}/review`, {
    method: 'PATCH', headers: { cookie: otherCookie, 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approved' }),
  })
  assert.equal(claimReview.status, 200)
  assert.equal((await claimReview.json()).claim.status, 'approved')
  assert.equal((await (await fetch(`${baseUrl}/api/items/${matchedFound.id}`)).json()).item.status, 'resolved')
  const ownerNotifications = await fetch(`${baseUrl}/api/notifications/mine`, { headers: { cookie: ownerCookie } })
  assert.equal(ownerNotifications.status, 200)
  assert.ok((await ownerNotifications.json()).unreadCount > 0)
  assert.equal((await fetch(`${baseUrl}/api/notifications/read-all`, { method: 'PATCH', headers: { cookie: ownerCookie } })).status, 200)

  const locationSearch = await fetch(`${baseUrl}/api/items/locations?q=Integration%20Library`)
  assert.equal((await locationSearch.json()).locations[0].name, locationsToClean[0])

  const filtered = await fetch(`${baseUrl}/api/items?reportType=lost&categoryId=${electronics.id}&locationId=${lostItem.location.id}&status=open&q=${testMarker}`)
  assert.equal(filtered.status, 200)
  const filteredResult = await filtered.json()
  assert.equal(filteredResult.pagination.total, 1)
  assert.equal(filteredResult.items[0].id, lostItem.id)

  const foundFilter = await fetch(`${baseUrl}/api/items?reportType=found&q=${testMarker}`)
  const foundResults = await foundFilter.json()
  assert.ok(foundResults.items.some((item) => item.id === foundItem.id))
  assert.ok(foundResults.items.some((item) => item.id === matchedFound.id))
  const mine = await fetch(`${baseUrl}/api/items/mine?limit=10`, { headers: { cookie: ownerCookie } })
  assert.equal((await mine.json()).pagination.total, 2)
  assert.equal((await (await fetch(`${baseUrl}/api/items/mine`, { headers: { cookie: otherCookie } })).json()).pagination.total, 1)
  assert.equal((await fetch(`${baseUrl}/api/items/mine/${lostItem.id}`, { headers: { cookie: otherCookie } })).status, 403)

  const imageResponse = await fetch(`${baseUrl}${lostItem.images[0].url}`)
  assert.equal(imageResponse.status, 200)
  assert.equal(imageResponse.headers.get('content-type'), 'image/png')
  assert.equal(imageResponse.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()), png)
  const publicPhotoWithExpiredSession = await fetch(`${baseUrl}${lostItem.images[0].url}`, { headers: { cookie: 'findit_session=invalid.expired.token' } })
  assert.equal(publicPhotoWithExpiredSession.status, 200)

  const badImage = await postItem(ownerCookie, {
    reportType: 'lost', title: 'Executable masquerading as image',
    description: 'This should be rejected because the content is not an image.',
    categoryId: electronics.id, locationName: locationsToClean[0], eventDate,
  }, [{ bytes: Buffer.from('MZ fake executable'), type: 'image/png', name: 'picture.png' }])
  assert.equal(badImage.status, 400)

  const invalidMime = await postItem(ownerCookie, {
    reportType: 'found', title: 'Unsupported upload type',
    description: 'This should be rejected because the declared file type is unsupported.',
    categoryId: electronics.id, locationName: locationsToClean[0], eventDate,
  }, [{ bytes: png, type: 'application/octet-stream', name: 'document.bin' }])
  assert.equal(invalidMime.status, 400)

  const tooManyImages = await postItem(ownerCookie, {
    reportType: 'found', title: 'Too many photos', description: 'This report contains too many photos.',
    categoryId: electronics.id, locationName: locationsToClean[0], eventDate,
  }, Array.from({ length: 5 }, () => ({ bytes: png, type: 'image/png' })))
  assert.equal(tooManyImages.status, 400)

  const tooLarge = await postItem(ownerCookie, {
    reportType: 'found', title: 'Oversized photo', description: 'This report contains an oversized photo.',
    categoryId: electronics.id, locationName: locationsToClean[0], eventDate,
  }, [{ bytes: Buffer.alloc(5 * 1024 * 1024 + 1, 1), type: 'image/png' }])
  assert.equal(tooLarge.status, 413)

  const editFields = {
    title: `Silver calculator updated ${testMarker}`,
    description: `Silver calculator ${testMarker} with the small blue mark on its back, checked again.`,
    categoryId: electronics.id,
    locationName: locationsToClean[0],
    eventDate,
    status: 'resolved',
  }
  const unauthorizedUpdate = await fetch(`${baseUrl}/api/items/${lostItem.id}`, { method: 'PATCH', headers: { cookie: otherCookie }, body: multipart(editFields) })
  assert.equal(unauthorizedUpdate.status, 403)
  assert.equal((await fetch(`${baseUrl}/api/items/${lostItem.id}`, { method: 'DELETE', headers: { cookie: otherCookie } })).status, 403)
  assert.equal((await fetch(`${baseUrl}/api/items/${lostItem.id}/images/${lostItem.images[0].id}`, { method: 'DELETE', headers: { cookie: otherCookie } })).status, 403)

  const edited = await fetch(`${baseUrl}/api/items/${lostItem.id}`, {
    method: 'PATCH',
    headers: { cookie: ownerCookie },
    body: multipart(editFields, [{ bytes: png, type: 'image/png', name: 'second.png' }]),
  })
  assert.equal(edited.status, 200)
  lostItem = (await edited.json()).item
  assert.equal(lostItem.status, 'resolved')
  assert.equal(lostItem.images.length, 2)

  const resolvedFilter = await fetch(`${baseUrl}/api/items?status=resolved&q=${testMarker}`)
  assert.ok((await resolvedFilter.json()).items.some((item) => item.id === lostItem.id))

  const removedPhoto = await fetch(`${baseUrl}/api/items/${lostItem.id}/images/${lostItem.images[0].id}`, { method: 'DELETE', headers: { cookie: ownerCookie } })
  assert.equal(removedPhoto.status, 200)
  const updatedAfterImageRemoval = (await removedPhoto.json()).item
  assert.equal(updatedAfterImageRemoval.images.length, 1)
  assert.equal((await fetch(`${baseUrl}/api/items/images/${lostItem.images[0].id}`)).status, 404)

  const deletedFound = await fetch(`${baseUrl}/api/items/${foundItem.id}`, { method: 'DELETE', headers: { cookie: ownerCookie } })
  assert.equal(deletedFound.status, 204)
  assert.equal((await fetch(`${baseUrl}/api/items/${foundItem.id}`)).status, 404)

  const deletedLost = await fetch(`${baseUrl}/api/items/${lostItem.id}`, { method: 'DELETE', headers: { cookie: ownerCookie } })
  assert.equal(deletedLost.status, 204)
  assert.equal((await fetch(`${baseUrl}/api/items/${lostItem.id}`)).status, 404)

  const emptyAfterDelete = await fetch(`${baseUrl}/api/items?reportType=lost&q=${testMarker}`)
  assert.equal((await emptyAfterDelete.json()).pagination.total, 0)
})
