import {
  VerifyAuthChainHeadersOptions,
  rejectIfSigner,
} from '@dcl/crypto-middleware'

import RequestError from '../Route/error'

const SCENE_SIGNER = 'decentraland-kernel-scene'
const isNotSceneSigner = rejectIfSigner(SCENE_SIGNER)

/**
 * The `intent` the explorer stamps on the auth chain it signs as part of the comms handshake. The
 * auth helpers never read `intent`, and no deliberate caller of a signed-fetch route sends this
 * value, so metadata declaring it is not a deliberate call and is refused alongside the scene signer.
 */
const EXPLORER_COMMS_HANDSHAKE_INTENT = 'dcl:explorer:comms-handshake'

/**
 * Whether the metadata declares the explorer comms-handshake intent.
 *
 * `some` over every entry rather than a direct lookup, and case-folded on key and value, for the same
 * reason the signer gate stays `rejectIfSigner` rather than an exact comparison: a re-spelled `Intent`
 * key or a re-cased value is still signed, so a gate — not the signature — is what must refuse it. A
 * field present but not a string does not match.
 */
function carriesCommsHandshakeIntent(
  authMetadata: Record<string, unknown>
): boolean {
  return Object.entries(authMetadata).some(
    ([key, value]) =>
      key.toLowerCase() === 'intent' &&
      typeof value === 'string' &&
      value.toLowerCase() === EXPLORER_COMMS_HANDSHAKE_INTENT
  )
}

/**
 * Refuses requests a scene runtime signed on a visiting player's behalf, and requests that carry the
 * explorer's ambient comms-handshake intent.
 *
 * `rejectIfSigner` refuses a `signer` that is not already canonical rather than comparing it, which
 * covers what the signature cannot: a client signing `Decentraland-Kernel-Scene` itself produces a
 * valid signature, so only a gate can refuse it. Nothing is folded — the value reaching handlers is
 * what was signed.
 *
 * Key casing is left to the signature. The previous exact-match comparison could be defeated by
 * renaming the delivered property to `Signer`, because the pre-6.0.0 payload folded the metadata and
 * so did not cover its casing; `'signer' in authMetadata` was then false and the check fell through.
 * Under 6.x those bytes are signed, so a rename no longer verifies.
 *
 * The comms handshake is signed with the ordinary `dcl:explorer` signer, which the signer gate
 * accepts, so the `intent` it carries is refused separately: it is not a signer the handlers act on
 * but an ambient value no deliberate caller sends, and the auth helpers never read it.
 *
 * @param authMetadata - Parsed `x-identity-metadata` contents, if any.
 * @returns `true` when the request may proceed.
 * @throws RequestError 400 when the signer is the scene runtime, is not in canonical form, or the
 *   metadata declares the explorer comms-handshake intent.
 */
export function verifySigner(
  authMetadata: Record<string, unknown> | undefined
): boolean {
  const metadata = authMetadata ?? {}
  if (!isNotSceneSigner(metadata) || carriesCommsHandshakeIntent(metadata)) {
    throw new RequestError('Invalid signer', RequestError.BadRequest)
  }
  return true
}

/**
 * Options accepted by the auth helpers. Extends @dcl/crypto-middleware's verify
 * options with the legacy `verifyMetadataContent` name, which was renamed to
 * `metadataValidator` when migrating off decentraland-crypto-middleware.
 */
export type LegacyVerifyAuthChainHeadersOptions =
  VerifyAuthChainHeadersOptions & {
    /**
     * @deprecated renamed to `metadataValidator` in @dcl/crypto-middleware. It
     * is still forwarded to `metadataValidator` for backwards compatibility and
     * will be removed in a future major version.
     */
    verifyMetadataContent?: VerifyAuthChainHeadersOptions['metadataValidator']
  }

/**
 * Builds the options passed to @dcl/crypto-middleware's `verify`, defaulting the
 * metadata validator to {@link verifySigner} and honoring the legacy
 * `verifyMetadataContent` alias so consumers that haven't migrated keep
 * enforcing metadata validation instead of silently dropping it.
 */
export function resolveVerifyOptions(
  options: LegacyVerifyAuthChainHeadersOptions = {}
): VerifyAuthChainHeadersOptions {
  const { verifyMetadataContent, metadataValidator, ...rest } = options
  return {
    ...rest,
    // Coalesced rather than spread over: with `...rest` last, a caller passing
    // `metadataValidator: undefined` — easy to do when options are built dynamically — overwrote the
    // default with undefined and dropped the scene guard entirely.
    //
    // The current option is checked before the deprecated alias, matching the precedence `...rest`
    // gave it, so a stale `verifyMetadataContent` cannot shadow an intended `metadataValidator`.
    metadataValidator:
      metadataValidator ?? verifyMetadataContent ?? verifySigner,
  }
}
