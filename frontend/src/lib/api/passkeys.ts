import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser'
import { apiRequest } from './client'

function post<T>(path: string, body?: object) {
  return apiRequest<T>('/auth/passkeys/' + path, { method: 'POST', body: body && JSON.stringify(body) })
}

export async function signInWithPasskey() {
  const challenge = await post<{ challenge_id: string; options: PublicKeyCredentialRequestOptionsJSON }>('login/options')
  const credential = await startAuthentication({ optionsJSON: challenge.options })
  return post<{ access_token: string; refresh_token: string }>('login/verify', {
    challenge_id: challenge.challenge_id, credential,
  })
}

export async function addPasskey(password: string) {
  const challenge = await post<{ challenge_id: string; options: PublicKeyCredentialCreationOptionsJSON }>('register/options', { password })
  const credential = await startRegistration({ optionsJSON: challenge.options })
  await post('register/verify', { challenge_id: challenge.challenge_id, credential })
}
