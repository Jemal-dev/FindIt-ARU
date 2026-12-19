import { changeUserRole, changeUserStatus, createAdminAccount, getAdminAnalytics, listUsers } from './roles.service.js'
import { validateAdminAccount, validateRoleChange, validateUserListQuery, validateUserStatus } from './roles.validation.js'

export async function getUsers(request, response, next) {
  try { return response.json(await listUsers(validateUserListQuery(request.query))) } catch (error) { return next(error) }
}

export async function adminAnalytics(_request, response, next) {
  try { return response.json(await getAdminAnalytics()) } catch (error) { return next(error) }
}

export async function updateUserRole(request, response, next) {
  const validation = validateRoleChange(request.params.userId, request.body)
  if (validation.fields) return response.status(400).json({ error: 'Please correct the highlighted fields.', fields: validation.fields })

  try {
    const user = await changeUserRole(validation.value.userId, validation.value.role)
    return response.json({ user })
  } catch (error) {
    return next(error)
  }
}

export async function updateUserStatus(request, response, next) {
  try {
    const input = validateUserStatus(request.params.userId, request.body)
    const user = await changeUserStatus(request.user.id, input.userId, input.isActive)
    return response.json({ user })
  } catch (error) { return next(error) }
}

export async function createAdmin(request, response, next) {
  const validation = validateAdminAccount(request.body)
  if (validation.fields) return response.status(400).json({ error: 'Please correct the highlighted fields.', fields: validation.fields })
  try { return response.status(201).json({ user: await createAdminAccount(validation.value) }) } catch (error) { return next(error) }
}
