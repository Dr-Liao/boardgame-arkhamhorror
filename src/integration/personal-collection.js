import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from 'node:crypto'
import { COLLECTOR_CODE } from '../../content/campaigns/brethrenOfAsh/shared.js'

function profilePath() {
  return path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'boardgame-hall', 'arkhamhorror', 'collection.json')
}

const ownerId = key => createHash('sha256').update(key).digest('hex')
const rewardCodes = codes => Array.isArray(codes) && codes.includes(COLLECTOR_CODE) ? [COLLECTOR_CODE] : []
// A profile proves ownership against its current relay member, even after changing rooms or seats.
const payload = (room, member, codes) => Buffer.from(JSON.stringify(['arkham-collection-1', room, member, codes]))

function readProfile(file, create = true) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (!create) return null
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const data = {
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    codes: [],
  }
  const temporary = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(temporary, JSON.stringify(data), { mode: 0o600 })
    // Racing hall instances must keep the first key pair published for the profile.
    try { fs.linkSync(temporary, file) } catch (error) { if (error.code !== 'EEXIST') throw error }
  } finally {
    fs.rmSync(temporary, { force: true })
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

export function createPersonalCollection(resolvePath = profilePath) {
  const profile = create => readProfile(resolvePath(), create)
  return Object.freeze({
    local({ create = true } = {}) {
      const data = profile(create)
      return data && { id: ownerId(data.publicKey), codes: rewardCodes(data.codes) }
    },
    offer(room, member) {
      const data = profile()
      const codes = rewardCodes(data.codes)
      return { publicKey: data.publicKey, codes,
        signature: sign(null, payload(room, member, codes), data.privateKey).toString('base64') }
    },
    validate(offer, room, member) {
      if (typeof offer?.publicKey !== 'string' || offer.publicKey.length !== 60
        || typeof offer.signature !== 'string' || offer.signature.length !== 88) return null
      try {
        const key = createPublicKey({ key: Buffer.from(offer.publicKey, 'base64'), type: 'spki', format: 'der' })
        const codes = rewardCodes(offer.codes)
        if (key.asymmetricKeyType !== 'ed25519'
          || key.export({ type: 'spki', format: 'der' }).toString('base64') !== offer.publicKey
          || !verify(null, payload(room, member, codes), key, Buffer.from(offer.signature, 'base64'))) return null
        return { id: ownerId(offer.publicKey), codes }
      } catch {
        return null
      }
    },
    earned(state) {
      const campaign = state?.campaign
      if (campaign?.id === 'brethrenOfAsh' && campaign.records?.collectorEarned === true
        && campaign.scenarioResults?.some(result => result.scenarioId === 'queenOfAsh'
          && ['resolution1', 'resolution2', 'resolution3'].includes(result.resolution))) return [COLLECTOR_CODE]
      return []
    },
    requiresOwnership(move) {
      return move?.action === 'hubSetDeck' && Array.isArray(move.codes) && move.codes.includes(COLLECTOR_CODE)
    },
    claim(receipt) {
      if (!rewardCodes(receipt?.codes).length) return false
      const data = profile()
      if (receipt.owner !== ownerId(data.publicKey) || rewardCodes(data.codes).length) return false
      const file = resolvePath()
      const temporary = file + '.' + randomUUID() + '.tmp'
      try {
        fs.writeFileSync(temporary, JSON.stringify({ ...data, codes: [COLLECTOR_CODE] }), { mode: 0o600 })
        fs.renameSync(temporary, file)
      } finally {
        fs.rmSync(temporary, { force: true })
      }
      return true
    },
  })
}

export const personalCollection = createPersonalCollection()
